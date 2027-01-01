package org.staticcollective.pond;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ClipData;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowManager;
import android.graphics.Color;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class PondActivity extends Activity {
 private static final String ORIGIN="https://pond.local/";
 private static final int CAMERA=101,IMPORT=102,EXPORT=103;
 private WebView web;
 private PermissionRequest pending;
 private ValueCallback<Uri[]> picker;
 private byte[] pendingBytes;
 private String pendingName;

 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  web=new WebView(this);web.setBackgroundColor(Color.rgb(8,28,32));
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(false);
  s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setAllowFileAccessFromFileURLs(false);
  s.setAllowUniversalAccessFromFileURLs(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setBlockNetworkLoads(true);s.setJavaScriptCanOpenWindowsAutomatically(false);
  s.setSupportMultipleWindows(false);
  web.addJavascriptInterface(new ExportBridge(),"PondAndroid");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onPermissionRequest(PermissionRequest r){
    runOnUiThread(()->{
     if(!"https".equals(r.getOrigin().getScheme())||!"pond.local".equals(r.getOrigin().getHost())||r.getResources().length!=1||!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0])){r.deny();return;}
     if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED){r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});return;}
     if(pending!=null){r.deny();return;}
     pending=r;requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);
    });
   }
   @Override public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
   @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(picker!=null)picker.onReceiveValue(null);picker=cb;
    Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("application/json");intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,p.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
    try{startActivityForResult(intent,IMPORT);}catch(Exception e){picker=null;cb.onReceiveValue(null);}
    return true;
   }
  });
  setContentView(web);
  try(InputStream in=getAssets().open("pond.html")){ByteArrayOutputStream buf=new ByteArrayOutputStream();byte[] chunk=new byte[8192];for(int n;(n=in.read(chunk))!=-1;)buf.write(chunk,0,n);web.loadDataWithBaseURL(ORIGIN,buf.toString("UTF-8"),"text/html","UTF-8",null);}
  catch(IOException e){Toast.makeText(this,"Local laboratory asset missing.",Toast.LENGTH_LONG).show();}
 }
 @Override public void onRequestPermissionsResult(int code,String[] p,int[] g){
  super.onRequestPermissionsResult(code,p,g);
  if(code==CAMERA&&pending!=null){PermissionRequest r=pending;pending=null;if(g.length==1&&g[0]==PackageManager.PERMISSION_GRANTED)r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});else r.deny();}
 }
 public final class ExportBridge {
  @JavascriptInterface public void save(String name,String json){
   runOnUiThread(()->{
    if(pendingBytes!=null){sendSave(false,name);return;}
    try{if(name==null||!name.matches("[A-Za-z0-9_-]{1,100}\\.json")||json==null||json.length()>5000000)throw new IllegalArgumentException();
     new JSONObject(json);byte[] bytes=json.getBytes(StandardCharsets.UTF_8);if(bytes.length>5000000)throw new IllegalArgumentException();
     pendingBytes=bytes;pendingName=name;
     Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/json");i.putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(i,EXPORT);
    }catch(Exception e){pendingBytes=null;pendingName=null;sendSave(false,name);}
   });
  }
 }
 private void sendSave(boolean ok,String name){web.evaluateJavascript("window.pondSaveResult("+ok+","+JSONObject.quote(name==null?"":name)+")",null);}
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  if(code==IMPORT&&picker!=null){ValueCallback<Uri[]> cb=picker;picker=null;Uri[] out=null;
   if(result==RESULT_OK&&data!=null){ClipData clip=data.getClipData();if(clip!=null){out=new Uri[clip.getItemCount()];for(int n=0;n<out.length;n++)out[n]=clip.getItemAt(n).getUri();}else if(data.getData()!=null)out=new Uri[]{data.getData()};}
   cb.onReceiveValue(out);
  }else if(code==EXPORT&&pendingBytes!=null){boolean ok=false;String name=pendingName;
   if(result==RESULT_OK&&data!=null&&data.getData()!=null)try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){if(out!=null){out.write(pendingBytes);ok=true;}}catch(Exception e){ok=false;}
   pendingName=null;pendingBytes=null;sendSave(ok,name);
  }
 }
 @Override protected void onPause(){super.onPause();if(web!=null)web.evaluateJavascript("window.pondPause&&window.pondPause()",null);}
 @Override protected void onDestroy(){if(pending!=null)pending.deny();if(picker!=null)picker.onReceiveValue(null);if(web!=null){web.removeJavascriptInterface("PondAndroid");web.destroy();}super.onDestroy();}
 @Override public void onBackPressed(){new AlertDialog.Builder(this).setTitle("Leave the laboratory?").setMessage("Unsaved captures will be lost. Save a checkpoint or finished session first.").setNegativeButton("Stay",null).setPositiveButton("Leave",(d,w)->finish()).show();}
}
