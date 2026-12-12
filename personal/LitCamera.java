package com.finnexus.personal;

import android.graphics.ImageFormat;
import android.hardware.camera2.*;
import android.media.Image;
import android.media.ImageReader;
import android.os.*;
import android.util.*;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;

// Camera2 owns the rear sensor and torch together when WebView can't control the LED.
final class LitCamera {
    private final HandlerThread thread = new HandlerThread("LitScanner");
    private final Handler worker;
    private CameraDevice device;
    private ImageReader reader;
    private volatile String frame;
    private int generation;
    private boolean lit;
    LitCamera() {
        thread.start();
        worker = new Handler(thread.getLooper());
    }
    void stop(){ worker.post(this::release); }
    void destroy(){ stop(); thread.quitSafely(); }
    synchronized String take(){ String out=frame; frame=null; return out; }
    private void release(){
        generation++;
        lit=false;
        frame=null;
        if(device!=null){ device.close(); device=null; }
        if(reader!=null){ reader.close(); reader=null; }
    }
    private void fail(int token){
        if(generation==token){ release(); frame="error"; }
    }
    void start(CameraManager manager, int rotation){
        worker.post(()->{
            release();
            int token=generation;
            try {
                for(String id:manager.getCameraIdList()){
                    CameraCharacteristics c=manager.getCameraCharacteristics(id);
                    if(!Integer.valueOf(CameraCharacteristics.LENS_FACING_BACK).equals(c.get(CameraCharacteristics.LENS_FACING))
                       || !Boolean.TRUE.equals(c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) continue;
                    Size size=Arrays.stream(c.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
                        .getOutputSizes(ImageFormat.YUV_420_888))
                        .filter(s->s.getWidth()<=1440 && s.getHeight()<=1080)
                        .min(Comparator.comparingInt(s->Math.abs(s.getWidth()-1280)+Math.abs(s.getHeight()-720))).get();
                    int angle=(c.get(CameraCharacteristics.SENSOR_ORIENTATION)-rotation+360)%360;
                    manager.openCamera(id,new CameraDevice.StateCallback(){
                        public void onDisconnected(CameraDevice d){ d.close(); fail(token); }
                        public void onError(CameraDevice d,int code){ d.close(); fail(token); }
                        public void onOpened(CameraDevice d){
                            if(token!=generation){ d.close();return; }
                            device=d;
                            try { configure(token,size,angle,c); } catch(Exception e){fail(token);}
                        }
                    },worker);
                    return;
                }
            } catch(Exception ignored){}
            fail(token);
        });
    }
    private void configure(int token,Size size,int angle,CameraCharacteristics c) throws Exception {
        int w=size.getWidth(), h=size.getHeight();
        reader=ImageReader.newInstance(w,h,ImageFormat.YUV_420_888,3);
        reader.setOnImageAvailableListener(r->{
            if(token!=generation)return;
            try(Image img=r.acquireLatestImage()){
                if(img==null || !lit || frame!=null)return;
                Image.Plane y=img.getPlanes()[0];
                ByteBuffer bytes=y.getBuffer();
                byte[] pixels=new byte[w*h];
                for(int row=0;row<h;row++){
                    bytes.position(row*y.getRowStride());
                    bytes.get(pixels,row*w,w);
                }
                frame=w+","+h+","+angle+","+Base64.encodeToString(pixels,Base64.NO_WRAP);
            }catch(RuntimeException e){fail(token);}
        },worker);
        CaptureRequest.Builder request=device.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
        request.addTarget(reader.getSurface());
        request.set(CaptureRequest.CONTROL_AE_MODE,CaptureRequest.CONTROL_AE_MODE_ON);
        request.set(CaptureRequest.FLASH_MODE,CaptureRequest.FLASH_MODE_TORCH);
        for(int mode:c.get(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES))
            if(mode==CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
                request.set(CaptureRequest.CONTROL_AF_MODE,mode);
        device.createCaptureSession(Collections.singletonList(reader.getSurface()),new CameraCaptureSession.StateCallback(){
            public void onConfigureFailed(CameraCaptureSession s){fail(token);}
            public void onConfigured(CameraCaptureSession s){
                if(token!=generation){s.close();return;}
                try {
                    s.setRepeatingRequest(request.build(),new CameraCaptureSession.CaptureCallback(){
                        public void onCaptureCompleted(CameraCaptureSession session,CaptureRequest req,TotalCaptureResult result){
                            if(token!=generation)return;
                            Integer state=result.get(CaptureResult.FLASH_STATE);
                            lit=state==null || state==CaptureResult.FLASH_STATE_FIRED || state==CaptureResult.FLASH_STATE_PARTIAL;
                        }
                    },worker);
                } catch(Exception e){fail(token);}
            }
        },worker);
    }
}
