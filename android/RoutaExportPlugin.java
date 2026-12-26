package com.ackfix.routa;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/** Export local UTF-8 or PDF. No network, storage permissions, or automatic sharing. */
@CapacitorPlugin(name = "RoutaExport")
public class RoutaExportPlugin extends Plugin {
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int MAX_LINES = 3000;
    private final AtomicBoolean busy = new AtomicBoolean(false);

    private String checkedMime(PluginCall call) {
        String mime = call.getString("mime", "");
        String name = call.getString("name", "");
        if (!name.matches("ROUTACK-[a-zA-Z0-9_-]{1,100}\\.(csv|gpx|pdf)")) throw new IllegalArgumentException("filename");
        if (name.endsWith(".csv") && mime.equals("text/csv")) return mime;
        if (name.endsWith(".gpx") && mime.equals("application/gpx+xml")) return mime;
        if (name.endsWith(".pdf") && mime.equals("application/pdf")) return mime;
        throw new IllegalArgumentException("format");
    }

    private List<String> lines(PluginCall call) throws Exception {
        JSArray values = call.getArray("lines");
        if (values == null || values.length() == 0 || values.length() > MAX_LINES) throw new IllegalArgumentException("rows");
        List<String> out = new ArrayList<>();
        int size = 0;
        for (int i=0;i<values.length();i++) {
            Object v=values.get(i);
            if (!(v instanceof String)) throw new IllegalArgumentException("row");
            String line=(String)v;
            if (line.length()>4096) throw new IllegalArgumentException("row length");
            size+=line.getBytes(StandardCharsets.UTF_8).length;
            if(size>MAX_BYTES) throw new IllegalArgumentException("size");
            out.add(line.replaceAll("[\\p{Cntrl}&&[^\\n\\t]]", ""));
        }
        return out;
    }

    private byte[] text(PluginCall call) {
        String data=call.getString("data", "");
        byte[] bytes=data.getBytes(StandardCharsets.UTF_8);
        if(bytes.length==0 || bytes.length>MAX_BYTES) throw new IllegalArgumentException("size");
        return bytes;
    }

    @PluginMethod
    public void save(final PluginCall call) {
        try {
            String mime=checkedMime(call);
            if(mime.equals("application/pdf")) lines(call); else text(call);
            if(!busy.compareAndSet(false,true)){call.reject("Export already open");return;}
            Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_TITLE, call.getString("name"));
            getActivity().runOnUiThread(() -> {
                try{startActivityForResult(call,intent,"documentChosen");}
                catch(Exception e){busy.set(false);call.reject("Document picker unavailable");}
            });
        } catch(Exception e) { call.reject("Invalid export"); }
    }

    @ActivityCallback
    private void documentChosen(PluginCall call, ActivityResult result) {
        if(call==null){busy.set(false);return;}
        if(result.getResultCode()!=Activity.RESULT_OK || result.getData()==null || result.getData().getData()==null){
            busy.set(false); JSObject response=new JSObject();response.put("cancelled",true);call.resolve(response);return;
        }
        Uri uri=result.getData().getData();
        new Thread(() -> {
            try(OutputStream stream=getContext().getContentResolver().openOutputStream(uri,"w")){
                if(stream==null)throw new IllegalStateException("no stream");
                if(checkedMime(call).equals("application/pdf")) writePdf(lines(call),stream);
                else stream.write(text(call));
                stream.flush();
                JSObject response=new JSObject();response.put("saved",true);call.resolve(response);
            }catch(Exception e){call.reject("Could not save export");}
            finally{busy.set(false);}
        },"routa-export").start();
    }

    private static void writePdf(List<String> rows, OutputStream out) throws Exception {
        final int pageWidth=595,pageHeight=842,margin=40,contentWidth=pageWidth-2*margin;
        TextPaint body=new TextPaint();body.setColor(Color.rgb(15,23,42));body.setAntiAlias(true);body.setTextSize(11);
        TextPaint bold=new TextPaint(body);bold.setTypeface(Typeface.create("sans-serif",Typeface.BOLD));bold.setTextSize(15);
        PdfDocument pdf=new PdfDocument();
        try {
            int number=1;PdfDocument.Page page=pdf.startPage(new PdfDocument.PageInfo.Builder(pageWidth,pageHeight,number).create());
            int y=margin;
            for(int i=0;i<rows.size();i++){
                TextPaint paint=i==0?bold:body;
                StaticLayout layout=StaticLayout.Builder.obtain(rows.get(i),0,rows.get(i).length(),paint,contentWidth)
                    .setAlignment(Layout.Alignment.ALIGN_NORMAL).setIncludePad(true).build();
                // Wrap each row and draw line by line, so even a long row can span pages.
                for(int line=0;line<layout.getLineCount();line++){
                    int h=layout.getLineBottom(line)-layout.getLineTop(line);
                    if(y+h>pageHeight-margin){pdf.finishPage(page);page=pdf.startPage(new PdfDocument.PageInfo.Builder(pageWidth,pageHeight,++number).create());y=margin;}
                    Canvas canvas=page.getCanvas();canvas.save();canvas.clipRect(margin,y,pageWidth-margin,y+h);
                    canvas.translate(margin,y-layout.getLineTop(line));layout.draw(canvas);canvas.restore();
                    y+=h;
                }
                y+=6;
            }
            pdf.finishPage(page);pdf.writeTo(out);
        } finally {pdf.close();}
    }
}
