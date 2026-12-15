import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Privacy-safe payload for sharing a Quantify social wall post to Facebook.
///
/// Sharing is strictly opt-in: only the sanitized post summary and public web
/// link are passed to Android's native share channel (or the official Facebook
/// web Share Dialog fallback), never tokens, emails, or private biometrics.
@immutable
class FacebookSharePayload {
  const FacebookSharePayload({
    required this.title,
    required this.caption,
    required this.shareUrl,
    required this.sharerUri,
    required this.fullShareText,
  });

  static const defaultShareBaseUrl = String.fromEnvironment(
    'SHARE_BASE_URL',
    defaultValue: 'https://web-production-eb67217f.up.railway.app/',
  );

  /// Builds a sanitized summary and official Facebook Share Dialog URI.
  factory FacebookSharePayload.fromPost({
    required String title,
    String body = '',
    String? habitName,
    String? metricLabel,
    String kind = 'checkin',
    String? baseUrl,
  }) {
    final prefix = switch (kind) {
      'streak' => '🔥 Racha en Quantify',
      'achievement' => '🏆 Logro en Quantify',
      'challenge_won' => '🏆 Reto ganado en Quantify',
      'challenge_created' => '🎯 Nuevo reto en Quantify',
      'challenge_progress' => '📈 Avance de reto en Quantify',
      _ => '✨ Avance en Quantify',
    };
    final parts = <String>[prefix, title.trim()];
    if (body.trim().isNotEmpty) {
      parts.add(body.trim());
    }
    if (habitName != null && habitName.trim().isNotEmpty) {
      parts.add('Hábito: ${habitName.trim()}');
    }
    if (metricLabel != null && metricLabel.trim().isNotEmpty) {
      parts.add(metricLabel.trim());
    }
    parts.add('#QuantifyCore');
    final caption = parts.where((p) => p.isNotEmpty).join('\n');

    final candidateBase = (baseUrl ?? defaultShareBaseUrl).trim();
    final parsedBase = Uri.tryParse(candidateBase);
    final resolvedBaseUrl =
        parsedBase != null &&
            parsedBase.scheme == 'https' &&
            parsedBase.host.isNotEmpty
        ? candidateBase
        : defaultShareBaseUrl;

    final sharerUri = Uri.https('www.facebook.com', '/sharer/sharer.php', {
      'u': resolvedBaseUrl,
      'quote': caption,
    });

    return FacebookSharePayload(
      title: title.trim(),
      caption: caption,
      shareUrl: resolvedBaseUrl,
      sharerUri: sharerUri,
      fullShareText: '$caption\n$resolvedBaseUrl',
    );
  }

  final String title;
  final String caption;
  final String shareUrl;
  final Uri sharerUri;
  final String fullShareText;
}

enum FacebookShareResult { opened, copiedOnly, failed }

typedef FacebookShareLauncher =
    Future<FacebookShareResult> Function(FacebookSharePayload payload);

/// Bridges social wall sharing to Android Facebook/chooser intents with clipboard backup.
class FacebookShareService {
  static const MethodChannel _channel = MethodChannel('com.quantify.app/share');
  static FacebookShareLauncher? testOverride;

  static Future<FacebookShareResult> share(FacebookSharePayload payload) async {
    final override = testOverride;
    if (override != null) {
      return override(payload);
    }

    try {
      await Clipboard.setData(ClipboardData(text: payload.caption));
    } catch (_) {
      // Clipboard backup is best-effort.
    }

    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) {
      return FacebookShareResult.copiedOnly;
    }

    try {
      final outcome = await _channel.invokeMethod<String>('shareToFacebook', {
        'sharerUrl': payload.sharerUri.toString(),
        'text': payload.fullShareText,
        'subject': payload.title,
      });
      if (outcome == 'opened' || outcome == 'chooser') {
        return FacebookShareResult.opened;
      }
      return FacebookShareResult.copiedOnly;
    } on MissingPluginException {
      return FacebookShareResult.copiedOnly;
    } on PlatformException {
      return FacebookShareResult.failed;
    }
  }
}
