package com.finnexus.personal;
import android.webkit.WebView;
import android.util.Log;

/** Test runner only. Use on an empty emulator with no payment accounts. */
final class DeviceProbe {
    static void inspect(WebView view) {
        view.postDelayed(()->view.evaluateJavascript(
            "JSON.stringify([document.title,typeof window.fnBack,!!document.querySelector('.hero'),document.body.innerText.slice(0,110)])",
            result->Log.i("FinTest","DOM "+result)),2500);
        view.postDelayed(()->view.evaluateJavascript(
            "!!document.querySelector('.hero') && !!document.querySelector('[data-a=Pay]')",
            result->{
                Log.i("FinTest","dashboard "+result);
                if(!"true".equals(result))return;
                view.evaluateJavascript("document.querySelector('[data-a=Pay]').click()",null);
                view.postDelayed(()->view.evaluateJavascript(
                    "document.querySelector('[name=raw]').value='test@upi'; document.querySelector('#recipient').requestSubmit()",null),500);
                view.postDelayed(()->view.evaluateJavascript(
                    "!!document.querySelector('dialog .danger') && JSON.parse(FinLocal.load()).events[0].verdict==='Blocked'",
                    ok->Log.i("FinTest","encrypted block "+ok)),3500);
            }),5000);
    }
}
