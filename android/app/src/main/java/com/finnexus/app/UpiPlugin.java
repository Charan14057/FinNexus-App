package com.finnexus.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Upi")
public class UpiPlugin extends Plugin {
    @PluginMethod public void open(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                Uri data = Uri.parse(call.getString("uri", ""));
                if (!"upi".equals(data.getScheme()) || !"pay".equals(data.getAuthority())
                    || !"".equals(data.getPath()) || data.getFragment() != null
                    || !"INR".equals(data.getQueryParameter("cu"))
                    || !data.getQueryParameter("pa").matches("[a-z0-9][a-z0-9._-]{1,126}@[a-z0-9]{2,64}")
                    || !data.getQueryParameter("am").matches("[0-9]{1,9}[.][0-9]{2}")
                    || "0.00".equals(data.getQueryParameter("am"))) {
                    call.reject("Invalid payment");
                    return;
                }
                Intent intent = new Intent(Intent.ACTION_VIEW, data);
                if (intent.resolveActivity(getContext().getPackageManager()) == null) {
                    call.reject("No UPI app");
                    return;
                }
                getActivity().startActivity(Intent.createChooser(intent, "Choose a UPI app"));
                call.resolve(); // Launch only. Never interpret this as a payment result.
            } catch (RuntimeException error) {
                call.reject("Launch failed");
            }
        });
    }
}
