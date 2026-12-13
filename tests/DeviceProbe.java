package com.finnexus.personal;
import android.webkit.WebView;
import android.util.Log;

/** Test build only. Runs against an empty emulator with no linked account. */
final class DeviceProbe {
    static void inspect(WebView view) {
        view.postDelayed(()->view.evaluateJavascript(
            "(()=>{const tap=a=>document.querySelector('[data-a='+a+']').click();tap('close');setTimeout(()=>tap('Wallet'),150);setTimeout(()=>tap('add'),400)})()",null),22500);
        view.postDelayed(()->{
            boolean visible=view.getRootWindowInsets().isVisible(android.view.WindowInsets.Type.ime());
            Log.i("FinTest","keyboard "+visible);
            view.evaluateJavascript("document.activeElement.name==='name' && !document.activeElement.readOnly",ok->Log.i("FinTest","editable "+ok));
        },26000);
        view.postDelayed(()->view.evaluateJavascript(
            "(()=>{const tap=a=>document.querySelector('[data-a='+a+']').click();tap('close');setTimeout(()=>tap('Profile'),200);setTimeout(()=>tap('logout'),500);setTimeout(()=>tap('signOut'),900)})()",null),27000);
        view.postDelayed(()->view.evaluateJavascript(
          "(()=>{const form=document.querySelector('#identity');form.elements.name.value='Test';form.elements.phone.value='9876501234';form.requestSubmit()})()",null),7000);
        view.postDelayed(()->view.evaluateJavascript(
          "document.querySelector('[value=phonepe]').click();document.querySelector('#chooseApp').requestSubmit()",null),8000);
        view.postDelayed(()->view.evaluateJavascript(
          "document.querySelector('[name=terms]').click();document.querySelector('#agree').requestSubmit()",null),9000);
        view.postDelayed(()->view.evaluateJavascript(
            "!!document.querySelector('.hero') && JSON.parse(FinLocal.load()).preference==='phonepe'",
            result->{
                Log.i("FinTest","dashboard "+result);
                if(!"true".equals(result))return;
                view.evaluateJavascript("document.querySelector('[data-a=Pay]').click()",null);
                view.postDelayed(()->view.evaluateJavascript(
                    "(()=>{const dt=new DataTransfer();dt.items.add(new File([Uint8Array.from(atob('TEST_QR_IMAGE'),c=>c.charCodeAt(0))],'test.png',{type:'image/png'}));const input=document.getElementById('file');input.files=dt.files;input.dispatchEvent(new Event('change'))})()",null),650);
                view.postDelayed(()->view.evaluateJavascript(
                    "!!document.querySelector('dialog .danger') && JSON.parse(FinLocal.load()).events[0].verdict==='Blocked'",
                    ok->Log.i("FinTest","encrypted block "+ok)),8500);
            }),12000);
    }
}
