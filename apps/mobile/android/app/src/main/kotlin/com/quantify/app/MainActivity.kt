package com.quantify.app

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
  private val shareChannel = "com.quantify.app/share"
  private val facebookSharerPrefix = "https://www.facebook.com/sharer/sharer.php"

  override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
    super.configureFlutterEngine(flutterEngine)
    MethodChannel(flutterEngine.dartExecutor.binaryMessenger, shareChannel)
      .setMethodCallHandler { call, result ->
        if (call.method != "shareToFacebook") {
          result.notImplemented()
          return@setMethodCallHandler
        }
        val sharerUrl = call.argument<String>("sharerUrl")
        val text = call.argument<String>("text") ?: ""
        val subject = call.argument<String>("subject") ?: "Quantify Core"
        if (sharerUrl == null || !sharerUrl.startsWith(facebookSharerPrefix)) {
          result.error("INVALID_URL", "Invalid Facebook share URL", null)
          return@setMethodCallHandler
        }
        try {
          val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(sharerUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          startActivity(viewIntent)
          result.success("opened")
        } catch (_: ActivityNotFoundException) {
          launchTextChooser(subject, text, result)
        } catch (_: Exception) {
          launchTextChooser(subject, text, result)
        }
      }
  }

  private fun launchTextChooser(
    subject: String,
    text: String,
    result: MethodChannel.Result,
  ) {
    try {
      val sendIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, subject)
        putExtra(Intent.EXTRA_TEXT, text)
      }
      val chooser = Intent.createChooser(sendIntent, "Compartir en Facebook").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(chooser)
      result.success("chooser")
    } catch (_: Exception) {
      result.error("UNAVAILABLE", "No share handler available", null)
    }
  }
}
