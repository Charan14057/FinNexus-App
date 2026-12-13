package com.finnexus.personal;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;

public final class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int AUTH=42, IMAGE=43, CAMERA=44;
    private WebView web;
    private FrameLayout container;
    private Button unlock;
    private Vault vault;
    private PermissionRequest camera;
    private final LitCamera litCamera=new LitCamera();
    private volatile boolean foreground;
    private ValueCallback<Uri[]> picker;
    private boolean checking;
    private volatile boolean unlocked;
    private long backgroundAt = -1;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        vault = new Vault(this);
        container = new FrameLayout(this);
        container.setBackgroundColor(Color.rgb(11,48,58));
        unlock = new Button(this);
        unlock.setText("Unlock FinNexus");
        unlock.setOnClickListener(v -> authenticate());
        container.addView(unlock,new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
        setContentView(container);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((view,insets) -> {
                android.graphics.Insets p=insets.getInsets(WindowInsets.Type.systemBars() |
                    WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(p.left,p.top,p.right,p.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
        authenticate();
    }
    @Override public void onBackPressed(){ back(); }
    private void back() {
        if (!unlocked || web == null) { finish(); return; }
        web.evaluateJavascript("typeof window.fnBack==='function' && window.fnBack()",result->{
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }
    private void authenticate() {
        if (checking || unlocked) return;
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (!km.isDeviceSecure()) {
            unlock.setText("Set a device screen lock to use FinNexus");
            unlock.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)));
            return;
        }
        Intent prompt = km.createConfirmDeviceCredentialIntent("Unlock FinNexus","Use your device screen lock");
        if (prompt == null) { unlock.setText("Unlock unavailable · tap to retry"); return; }
        checking=true;
        try { startActivityForResult(prompt,AUTH); }
        catch (RuntimeException e) {checking=false;unlock.setText("Unlock unavailable · tap to retry");}
    }
    @Override protected void onPause(){foreground=false;litCamera.stop();super.onPause();}
    @Override protected void onStop() {
        super.onStop();
        if (unlocked) {
            backgroundAt = SystemClock.elapsedRealtime();
            if (web!=null) web.setVisibility(View.INVISIBLE);
            handler.postDelayed(lock,60000);
        }
    }
    private final Runnable lock = () -> {
        if (backgroundAt < 0) return;
        endSession();
    };
    private void endSession(){
        handler.removeCallbacks(lock);
        litCamera.stop();
        unlocked=false;
        if (web!=null) {
            if (picker!=null) {picker.onReceiveValue(null);picker=null;}
            if (camera!=null) {camera.deny();camera=null;}
            container.removeView(web);
            web.destroy();
            web=null;
        }
        unlock.setText("Unlock FinNexus");
        unlock.setOnClickListener(v -> authenticate());
        unlock.setVisibility(View.VISIBLE);
    }
    @Override protected void onResume() {
        super.onResume();
        foreground=true;
        handler.removeCallbacks(lock);
        if (backgroundAt>=0 && (SystemClock.elapsedRealtime()-backgroundAt>=60000 || getSystemService(KeyguardManager.class).isDeviceLocked())) lock.run();
        backgroundAt=-1;
        if (web!=null) web.setVisibility(View.VISIBLE);
        if (!unlocked && getSystemService(KeyguardManager.class).isDeviceSecure()) {
            unlock.setText("Unlock FinNexus");
            unlock.setOnClickListener(v->authenticate());
        }
    }
    @Override protected void onDestroy() {
        litCamera.destroy();
        handler.removeCallbacksAndMessages(null);
        unlocked=false;
        if (web!=null) {container.removeView(web);web.destroy();web=null;}
        super.onDestroy();
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if (code==AUTH) {
            checking=false;
            if (result==RESULT_OK) {
                unlocked=true;
                unlock.setVisibility(View.GONE);
                openWeb();
            }
        } else if (code==IMAGE && picker!=null) {
            Uri u = result==RESULT_OK && data!=null ? data.getData() : null;
            picker.onReceiveValue(u!=null && "content".equals(u.getScheme()) ? new Uri[]{u} : null);
            picker=null;
        }
    }
    private void openWeb() {
        try { web = new WebView(this); }
        catch(RuntimeException e) {
            unlocked=false;
            unlock.setVisibility(View.VISIBLE);
            unlock.setText("Update Android System WebView, then retry");
            return;
        }
        web.setBackgroundColor(Color.rgb(11,48,58));
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail) {
                litCamera.stop();
                container.removeView(view);
                if (view==web) {
                    web=null;
                    unlocked=false;
                    camera=null;
                    picker=null;
                    handler.removeCallbacks(lock);
                    unlock.setVisibility(View.VISIBLE);
                    unlock.setText("WebView stopped. Tap to unlock and retry.");
                    message("If this repeats, update Android System WebView.");
                }
                view.destroy();
                return true;
            }
            @Override public void onPageFinished(WebView view,String url) {
                view.evaluateJavascript("typeof window.fnBack==='function'", result->{
                    if (!"true".equals(result) && view==web) {
                        message("App failed to start. Update Android System WebView and reopen FinNexus.");
                    }
                });
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String url=req.getUrl().toString();
                if (url.startsWith(ROOT)) {
                    String path=url.substring(ROOT.length());
                    String type;
                    switch(path) {
                        case "index.html":type="text/html";break;
                        case "reader.wasm":type="application/wasm";break;
                        case "app.js":type="application/javascript";break;
                        case "font.woff2":type="font/woff2";break;
                        case "logo.svg":type="image/svg+xml";break;
                        case "icon-192.png":case "icon-512.png":type="image/png";break;
                        case "style.css":type="text/css";break;
                        case "manifest.webmanifest":type="application/manifest+json";break;
                        default:return denied();
                    }
                    try {return new WebResourceResponse(type,"UTF-8",getAssets().open(path));}
                    catch(IOException e){return denied();}
                }
                return denied();
            }
            private WebResourceResponse denied(){
                return new WebResourceResponse("text/plain","UTF-8",403,"Denied",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest r) {
                String[] resources=r.getResources();
                if (!unlocked || camera!=null || !ROOT.equals(r.getOrigin().toString().replaceAll("/+$","")+"/") ||
                    resources.length!=1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) {
                    r.deny();return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED) {
                    r.grant(resources);return;
                }
                camera=r;
                requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){ if (camera==r) camera=null; }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if (!unlocked || picker!=null) { callback.onReceiveValue(null);return true; }
                picker=callback;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try {startActivityForResult(pick,IMAGE);}
                catch (RuntimeException e){picker=null;callback.onReceiveValue(null);message("No image picker available. Enter a UPI ID.");}
                return true;
            }
        });
        web.addJavascriptInterface(new Local(),"FinLocal");
        container.addView(web,new FrameLayout.LayoutParams(-1,-1));
        web.loadUrl(ROOT+"index.html");
    }
    private void message(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
    @Override public void onRequestPermissionsResult(int request,String[] perms,int[] grants) {
        super.onRequestPermissionsResult(request,perms,grants);
        if (request!=CAMERA || camera==null) return;
        PermissionRequest r=camera;camera=null;
        if (unlocked && grants.length==1 && grants[0]==PackageManager.PERMISSION_GRANTED)
            r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else r.deny();
    }
    private String target(String preference) {
        if ("phonepe".equals(preference)) return "com.phonepe.app";
        if ("gpay".equals(preference)) return "com.google.android.apps.nbu.paisa.user";
        return null;
    }
    public final class Local {
        @JavascriptInterface public void logout(){
            runOnUiThread(()->{if(unlocked) endSession();});
        }
        @JavascriptInterface public void keyboard(){
            runOnUiThread(()->{
                if(!foreground || !unlocked || web==null)return;
                WebView editor=web;
                editor.requestFocus();
                editor.postDelayed(()->{
                    if(unlocked && foreground && web==editor && editor.hasFocus())
                        getSystemService(android.view.inputmethod.InputMethodManager.class).showSoftInput(editor,0);
                },120);
            });
        }
        @JavascriptInterface public void startLit(){runOnUiThread(()->{
            if(unlocked && foreground && cameraAllowed())litCamera.start(getSystemService(android.hardware.camera2.CameraManager.class),getWindowManager().getDefaultDisplay().getRotation()*90);
        });}
        @JavascriptInterface public String litFrame(){return foreground && unlocked ? litCamera.take():null;}
        @JavascriptInterface public void stopLit(){litCamera.stop();}
        @JavascriptInterface public boolean available(String preference) {
            if (!unlocked) return false;
            Intent i = new Intent(Intent.ACTION_VIEW,Uri.parse("upi://pay")).setPackage(target(preference));
            return i.resolveActivity(getPackageManager())!=null;
        }
        @JavascriptInterface public boolean cameraAllowed(){
            return checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public String load(){
            if (unlocked) try {return vault.read();} catch(Exception ignored){}
            return "";
        }
        @JavascriptInterface public boolean save(String value){
            if (unlocked) try {vault.write(value);return true;} catch(Exception ignored){}
            return false;
        }
        @JavascriptInterface public void settings(){
            runOnUiThread(()->{if(unlocked)startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:"+getPackageName())));});
        }
        @JavascriptInterface public void pay(String link){
            runOnUiThread(()->{
                if (!unlocked || web==null) return;
                if (backgroundAt>=0) { web.evaluateJavascript("window.fnLaunch(false)",null); return; }
                boolean launched=false;
                try {
                    JSONObject state = new JSONObject(vault.read());
                    JSONObject pending = state.getJSONObject("pending");
                    Uri u=Uri.parse(link);
                    if (!link.equals(pending.getString("link")) || !link.startsWith("upi://pay?") ||
                        u.getFragment()!=null || !pending.getString("pa").equals(u.getQueryParameter("pa")) ||
                        !"INR".equals(u.getQueryParameter("cu")) ||
                        java.math.BigDecimal.valueOf(pending.getLong("amount"),2).compareTo(new java.math.BigDecimal(u.getQueryParameter("am")))!=0)
                        throw new IllegalArgumentException();
                    String preference=state.optString("preference");
                    String selected=pending.getString("chosen");
                    if(!"choose".equals(preference) && !preference.equals(selected))throw new IllegalArgumentException();
                    String preferred=target(selected);
                    if(preferred==null)throw new IllegalArgumentException();
                    Intent intent=new Intent(Intent.ACTION_VIEW,u).setPackage(preferred);
                    if (intent.resolveActivity(getPackageManager())!=null) {
                        startActivity(intent);
                        launched=true;
                    }
                } catch(Exception ignored){}
                web.evaluateJavascript("window.fnLaunch("+launched+")",null);
            });
        }
    }
}
