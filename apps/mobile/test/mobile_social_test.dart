import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_appauth/flutter_appauth.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:quantify_mobile/api/http_transport.dart';
import 'package:quantify_mobile/api/mobile_api.dart';
import 'package:quantify_mobile/identity/mobile_session.dart';
import 'package:quantify_mobile/prototype/facebook_share.dart';
import 'package:quantify_mobile/prototype/prototype_app.dart';

String _fakeJwt(Map<String, Object?> claims) {
  String b64(Map<String, Object?> json) =>
      base64Url.encode(utf8.encode(jsonEncode(json))).replaceAll('=', '');
  return '${b64({'alg': 'none', 'typ': 'JWT'})}.${b64(claims)}.sig';
}

class _SocialFakeAuth extends FlutterAppAuth {
  _SocialFakeAuth({
    required this.name,
    required this.email,
    required this.picture,
    required this.provider,
  });

  final String name;
  final String email;
  final String picture;
  final String provider;

  @override
  Future<AuthorizationTokenResponse> authorizeAndExchangeCode(
    AuthorizationTokenRequest request,
  ) async {
    final idToken = _fakeJwt({
      'sub': '11111111-1111-4111-8111-111111111111',
      'name': name,
      'email': email,
      'picture': picture,
      'identity_provider': provider,
    });
    return AuthorizationTokenResponse(
      'jwt-access-token',
      'jwt-refresh-token',
      DateTime.now().add(const Duration(minutes: 5)),
      idToken,
      'Bearer',
      const ['openid'],
      null,
      null,
    );
  }

  @override
  Future<TokenResponse> token(TokenRequest request) async =>
      throw StateError('refresh rejected');

  @override
  Future<EndSessionResponse> endSession(EndSessionRequest request) async =>
      EndSessionResponse('ok');
}

class _SocialFakeTransport implements MobileHttpTransport {
  final List<
    ({
      String method,
      Uri uri,
      Map<String, String> headers,
      Map<String, dynamic>? body,
    })
  >
  calls = [];

  final List<Map<String, dynamic>> habits = [];
  final Set<String> sharedHabitIds = <String>{};

  final Map<String, dynamic> selfProfile = {
    'id': '11111111-1111-4111-8111-111111111111',
    'friendCode': 'QC-ALICE1',
    'displayName': 'Usuario Quantify',
    'bio': 'Construyendo hábitos sostenibles un día a vez.',
    'occupation': '',
    'institution': '',
    'avatarDataUrl': null,
    'bannerPreset': 'aurora-obsidian',
    'bannerCustomUrl': null,
    'showcaseBadges': <Map<String, dynamic>>[],
    'level': 1,
    'xp': 0,
    'achievementsCount': 0,
    'bestStreak': 0,
  };

  final List<Map<String, dynamic>> friends = [
    {
      'id': '22222222-2222-4222-8222-222222222222',
      'friendCode': 'QC-CARLOS',
      'displayName': 'Carlos Vega',
      'bio': 'Corredor matutino',
      'occupation': 'Ingeniero',
      'institution': 'Quantify',
      'avatarDataUrl': null,
      'bannerPreset': 'emerald-peak',
      'bannerCustomUrl': null,
      'showcaseBadges': [
        {'id': 'streak-7', 'title': 'Semana imparable', 'icon': 'tendencia'},
      ],
      'level': 4,
      'xp': 360,
      'achievementsCount': 5,
      'bestStreak': 8,
    },
  ];

  final List<Map<String, dynamic>> incomingRequests = [
    {
      'id': 'req-in-1',
      'direction': 'incoming',
      'status': 'pending',
      'createdAt': '2026-12-14T10:00:00.000Z',
      'user': {
        'id': '33333333-3333-4333-8333-333333333333',
        'friendCode': 'QC-SOFIA9',
        'displayName': 'Sofía Luna',
        'bio': 'Lectura diaria',
        'occupation': '',
        'institution': '',
        'avatarDataUrl': null,
        'bannerPreset': 'cyber-horizon',
        'bannerCustomUrl': null,
        'showcaseBadges': <Object>[],
        'level': 3,
        'xp': 220,
        'achievementsCount': 3,
        'bestStreak': 5,
      },
    },
  ];

  final List<Map<String, dynamic>> outgoingRequests = [];

  final List<Map<String, dynamic>> challenges = [
    {
      'id': 'ch-1',
      'creatorId': '22222222-2222-4222-8222-222222222222',
      'creatorName': 'Carlos Vega',
      'title': 'Hidratación 7 días',
      'description': 'Tomar 8 vasos diarios',
      'habitName': 'Tomar agua',
      'targetValue': 8,
      'unit': 'vasos',
      'durationDays': 7,
      'startDate': '2026-12-14',
      'endDate': '2026-12-20',
      'status': 'active',
      'myStatus': 'invited',
      'winnerName': null,
      'participants': [
        {
          'profileId': '22222222-2222-4222-8222-222222222222',
          'displayName': 'Carlos Vega',
          'avatarDataUrl': null,
          'friendCode': 'QC-CARLOS',
          'level': 4,
          'status': 'accepted',
          'completedDays': 1,
          'totalProgress': 8,
          'progressPct': 14,
          'lastCheckInDate': '2026-12-14',
        },
        {
          'profileId': '11111111-1111-4111-8111-111111111111',
          'displayName': 'Usuario Quantify',
          'avatarDataUrl': null,
          'friendCode': 'QC-ALICE1',
          'level': 1,
          'status': 'invited',
          'completedDays': 0,
          'totalProgress': 0,
          'progressPct': 0,
          'lastCheckInDate': null,
        },
      ],
    },
  ];

  final List<Map<String, dynamic>> feed = [
    {
      'id': 'post-1',
      'authorId': '22222222-2222-4222-8222-222222222222',
      'authorName': 'Carlos Vega',
      'authorAvatarDataUrl': null,
      'authorBannerPreset': 'emerald-peak',
      'authorLevel': 4,
      'kind': 'streak',
      'title': '8 días corriendo temprano',
      'body': 'Sin fallar esta semana.',
      'habitName': 'Correr',
      'metricLabel': '8 días',
      'imageDataUrl': null,
      'createdAt': '2026-12-14T09:00:00.000Z',
      'reactionCounts': {'fire': 1, 'clap': 0, 'trophy': 0, 'muscle': 0},
      'myReaction': null,
      'comments': <Map<String, dynamic>>[],
    },
  ];

  final List<Map<String, dynamic>> nudges = [];

  MobileHttpResponse _json(int status, Object payload) => MobileHttpResponse(
    statusCode: status,
    body: jsonEncode(payload),
    headers: {'content-type': 'application/json'},
  );

  @override
  Future<MobileHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    String? body,
    Duration timeout = const Duration(seconds: 8),
  }) async {
    final decoded = body == null
        ? null
        : jsonDecode(body) as Map<String, dynamic>;
    calls.add((method: method, uri: uri, headers: headers, body: decoded));
    final path = uri.path;

    if (method == 'GET' && path == '/api/v1/me') {
      return _json(200, {
        'id': '11111111-1111-4111-8111-111111111111',
        'timeZone': 'America/Mexico_City',
        'roles': ['user'],
        'status': 'active',
      });
    }
    if (method == 'GET' && path == '/api/v1/habits') {
      return _json(200, {'items': habits, 'nextCursor': null});
    }
    if (method == 'POST' && path == '/api/v1/habits') {
      final created = {
        'id': 'hab-${habits.length + 1}',
        'name': decoded!['name'],
        'targetValue': decoded['targetValue'],
        'unit': decoded['unit'],
        'schedule': decoded['schedule'],
        'timeZone': decoded['timeZone'],
        'status': 'active',
        'version': 1,
        'createdAt': '2026-12-14T18:00:00Z',
        'updatedAt': '2026-12-14T18:00:00Z',
      };
      habits.add(created);
      return _json(201, created);
    }
    if (method == 'GET' && path.endsWith('/check-ins')) {
      return _json(200, {'items': <Object>[], 'nextCursor': null});
    }
    if (method == 'GET' && path.endsWith('/metrics')) {
      final segments = path.split('/');
      return _json(200, {
        'habitId': segments[segments.length - 2],
        'from': uri.queryParameters['from'],
        'to': uri.queryParameters['to'],
        'timeZone': 'America/Mexico_City',
        'ruleVersion': 'metrics-1.0.0',
        'calculatedAt': '2026-12-14T18:00:00.000Z',
        'eligiblePeriods': 0,
        'completedPeriods': 0,
        'completionRate': null,
        'currentStreak': 0,
        'longestStreak': 0,
        'noDataReason': 'NO_DATA',
      });
    }
    if (method == 'GET' && path == '/api/v1/me/dashboard/trends') {
      return _json(200, {'points': <Object>[]});
    }
    if (method == 'GET' && path == '/api/v1/me/dashboard/progress') {
      return _json(200, {
        'closed': {
          'opportunities': 0,
          'recorded': 0,
          'completed': 0,
          'partial': 0,
          'explicitZero': 0,
          'missing': 0,
          'completionRate': null,
          'coverageRate': null,
          'noDataReason': 'NO_DATA',
        },
        'open': {
          'opportunities': 0,
          'recorded': 0,
          'completed': 0,
          'partial': 0,
          'explicitZero': 0,
          'missing': 0,
          'completionRate': null,
          'coverageRate': null,
          'noDataReason': 'NO_DATA',
        },
        'futureOpportunities': 0,
      });
    }
    if (method == 'GET' && path == '/api/v1/me/assistant-consent') {
      return _json(200, {
        'granted': false,
        'policyVersion': 'assistant-v1',
        'updatedAt': null,
      });
    }
    if (method == 'GET' && path == '/api/v1/social/overview') {
      return _json(200, {
        'profile': selfProfile,
        'friends': friends,
        'incomingRequests': incomingRequests,
        'outgoingRequests': outgoingRequests,
        'leaderboard': [
          {
            'rank': 1,
            'profileId': '22222222-2222-4222-8222-222222222222',
            'displayName': 'Carlos Vega',
            'avatarDataUrl': null,
            'friendCode': 'QC-CARLOS',
            'level': 4,
            'xp': 360,
            'bestStreak': 8,
            'weeklyCompletedCount': 5,
            'challengesCompleted': 1,
            'score': 480,
            'isSelf': false,
          },
          {
            'rank': 2,
            'profileId': '11111111-1111-4111-8111-111111111111',
            'displayName': selfProfile['displayName'],
            'avatarDataUrl': selfProfile['avatarDataUrl'],
            'friendCode': selfProfile['friendCode'],
            'level': selfProfile['level'],
            'xp': selfProfile['xp'],
            'bestStreak': selfProfile['bestStreak'],
            'weeklyCompletedCount': 0,
            'challengesCompleted': 0,
            'score': 100,
            'isSelf': true,
          },
        ],
        'challenges': challenges,
        'feed': feed,
        'nudges': nudges,
        'sharedHabitIds': sharedHabitIds.toList(growable: false),
      });
    }
    if (method == 'PUT' && path == '/api/v1/social/profile') {
      for (final key in const [
        'displayName',
        'bio',
        'occupation',
        'institution',
        'avatarDataUrl',
        'bannerPreset',
        'showcaseBadges',
        'unlockedBadges',
        'achievementsCount',
        'level',
        'xp',
        'bestStreak',
      ]) {
        if (decoded!.containsKey(key)) {
          selfProfile[key] = decoded[key];
        }
      }
      return _json(200, selfProfile);
    }
    if (method == 'GET' && path == '/api/v1/social/users/search') {
      return _json(200, {
        'items': [
          {
            'id': '44444444-4444-4444-8444-444444444444',
            'friendCode': 'QC-MARIO4',
            'displayName': 'Mario Ruiz',
            'bio': 'Meditación y lectura',
            'occupation': '',
            'institution': '',
            'avatarDataUrl': null,
            'bannerPreset': 'laser-cobalt',
            'bannerCustomUrl': null,
            'showcaseBadges': <Object>[],
            'level': 2,
            'xp': 140,
            'achievementsCount': 2,
            'bestStreak': 4,
            'relation': 'none',
            'friendshipId': null,
          },
        ],
      });
    }
    if (method == 'GET' &&
        path == '/api/v1/social/users/22222222-2222-4222-8222-222222222222/profile') {
      return _json(200, {
        ...friends.first,
        'relation': 'friend',
        'friendshipId': 'f-1',
        'unlockedBadges': [
          {'id': 'first-habit', 'title': 'Primer hábito', 'icon': 'habitos'},
          {'id': 'streak-7', 'title': 'Semana imparable', 'icon': 'tendencia'},
        ],
        'sharedHabits': [
          {
            'id': 'h-friend-1',
            'name': 'Correr 5 km',
            'targetValue': 5,
            'unit': 'km',
            'status': 'active',
            'valueToday': 5,
            'currentStreak': 8,
          },
        ],
        'recentPosts': [
          feed.first,
        ],
      });
    }
    if (method == 'POST' && path == '/api/v1/social/friends/requests') {
      outgoingRequests.add({
        'id': 'req-out-1',
        'direction': 'outgoing',
        'status': 'pending',
        'createdAt': '2026-12-14T18:10:00.000Z',
        'user': {
          'id': '44444444-4444-4444-8444-444444444444',
          'friendCode': decoded?['friendCode'] ?? 'QC-MARIO4',
          'displayName': 'Mario Ruiz',
          'bio': 'Meditación',
          'occupation': '',
          'institution': '',
          'avatarDataUrl': null,
          'bannerPreset': 'laser-cobalt',
          'bannerCustomUrl': null,
          'showcaseBadges': <Object>[],
          'level': 2,
          'xp': 140,
          'achievementsCount': 2,
          'bestStreak': 4,
        },
      });
      return _json(201, {
        'id': 'req-out-1',
        'status': 'pending',
        'targetId': '44444444-4444-4444-8444-444444444444',
      });
    }
    if (method == 'POST' && path == '/api/v1/social/friends/requests/req-in-1/respond') {
      final accepted = incomingRequests.removeAt(0);
      if (decoded?['action'] == 'accept') {
        friends.add(accepted['user'] as Map<String, dynamic>);
      }
      return _json(201, {
        'id': 'req-in-1',
        'status': decoded?['action'] == 'accept' ? 'accepted' : 'declined',
      });
    }
    if (method == 'PUT' &&
        path.startsWith('/api/v1/social/habits/') &&
        path.endsWith('/share')) {
      final segments = path.split('/');
      final habitId = segments[segments.length - 2];
      if (decoded?['shared'] == true) {
        sharedHabitIds.add(habitId);
      } else {
        sharedHabitIds.remove(habitId);
      }
      return _json(200, {'sharedHabitIds': sharedHabitIds.toList()});
    }
    if (method == 'POST' && path == '/api/v1/social/challenges') {
      final created = {
        'id': 'ch-2',
        'creatorId': selfProfile['id'],
        'creatorName': selfProfile['displayName'],
        'title': decoded!['title'],
        'description': decoded['description'] ?? '',
        'habitName': decoded['habitName'],
        'targetValue': decoded['targetValue'],
        'unit': decoded['unit'],
        'durationDays': decoded['durationDays'],
        'startDate': '2026-12-14',
        'endDate': '2026-12-20',
        'status': 'active',
        'myStatus': 'accepted',
        'winnerName': null,
        'participants': [
          {
            'profileId': selfProfile['id'],
            'displayName': selfProfile['displayName'],
            'avatarDataUrl': null,
            'friendCode': selfProfile['friendCode'],
            'level': 1,
            'status': 'accepted',
            'completedDays': 0,
            'totalProgress': 0,
            'progressPct': 0,
            'lastCheckInDate': null,
          },
        ],
      };
      challenges.insert(0, created);
      return _json(201, created);
    }
    if (method == 'POST' && path == '/api/v1/social/challenges/ch-1/respond') {
      final ch = challenges.firstWhere((c) => c['id'] == 'ch-1');
      ch['myStatus'] = decoded?['action'] == 'accept' ? 'accepted' : 'declined';
      return _json(201, {'challengeId': 'ch-1', 'status': ch['myStatus']});
    }
    if (method == 'POST' && path == '/api/v1/social/challenges/ch-1/progress') {
      final ch = challenges.firstWhere((c) => c['id'] == 'ch-1');
      final parts = ch['participants'] as List<dynamic>;
      final me = parts[1] as Map<String, dynamic>;
      me['completedDays'] = 1;
      me['totalProgress'] = decoded!['value'];
      me['progressPct'] = 14;
      return _json(201, ch);
    }
    if (method == 'POST' && path == '/api/v1/social/feed') {
      final post = {
        'id': 'post-${feed.length + 1}',
        'authorId': selfProfile['id'],
        'authorName': selfProfile['displayName'],
        'authorAvatarDataUrl': selfProfile['avatarDataUrl'],
        'authorBannerPreset': selfProfile['bannerPreset'],
        'authorLevel': selfProfile['level'],
        'kind': decoded!['kind'] ?? 'checkin',
        'title': decoded['title'],
        'body': decoded['body'] ?? '',
        'habitName': decoded['habitName'],
        'metricLabel': decoded['metricLabel'],
        'imageDataUrl': null,
        'createdAt': '2026-12-14T18:20:00.000Z',
        'reactionCounts': {'fire': 0, 'clap': 0, 'trophy': 0, 'muscle': 0},
        'myReaction': null,
        'comments': <Map<String, dynamic>>[],
      };
      feed.insert(0, post);
      return _json(201, post);
    }
    if (method == 'POST' && path.endsWith('/reactions')) {
      final postId = path.split('/')[path.split('/').length - 2];
      final post = feed.firstWhere((p) => p['id'] == postId);
      final emoji = decoded!['emoji'] as String;
      final counts = post['reactionCounts'] as Map<String, dynamic>;
      if (post['myReaction'] == emoji) {
        counts[emoji] = (counts[emoji] as int) - 1;
        post['myReaction'] = null;
      } else {
        counts[emoji] = (counts[emoji] as int) + 1;
        post['myReaction'] = emoji;
      }
      return _json(201, {'postId': postId, 'emoji': post['myReaction']});
    }
    if (method == 'POST' && path.endsWith('/comments')) {
      final postId = path.split('/')[path.split('/').length - 2];
      final post = feed.firstWhere((p) => p['id'] == postId);
      final comment = {
        'id': 'c-1',
        'postId': postId,
        'authorId': selfProfile['id'],
        'authorName': selfProfile['displayName'],
        'authorAvatarDataUrl': selfProfile['avatarDataUrl'],
        'body': decoded!['body'],
        'createdAt': '2026-12-14T18:21:00.000Z',
      };
      (post['comments'] as List<dynamic>).add(comment);
      return _json(201, comment);
    }
    if (method == 'POST' && path == '/api/v1/social/nudges') {
      final nudge = {
        'id': 'nudge-${nudges.length + 1}',
        'senderId': selfProfile['id'],
        'senderName': selfProfile['displayName'],
        'recipientId': decoded!['recipientId'],
        'recipientName': 'Carlos Vega',
        'challengeId': decoded['challengeId'],
        'message': decoded['message'] ?? '¡Tú puedes!',
        'createdAt': '2026-12-14T18:22:00.000Z',
      };
      nudges.insert(0, nudge);
      return _json(201, nudge);
    }

    throw StateError('Unhandled route: $method $uri');
  }

  @override
  void close() {}
}

void main() {
  testWidgets(
    'red social sincroniza identidad Google, maneja amigos, retos, muro y privacidad por hábito',
    (tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final session = MobileSession(
        config: const MobileIdentityConfig(
          issuer: 'https://identity.example/realms/quantify',
        ),
        appAuth: _SocialFakeAuth(
          name: 'Alicia Google',
          email: 'alicia@example.com',
          picture: 'https://lh3.googleusercontent.com/a/avatar=s96-c',
          provider: 'google',
        ),
      );
      addTearDown(session.dispose);
      final transport = _SocialFakeTransport();

      await tester.pumpWidget(
        MobilePrototypeApp(
          session: session,
          apiConfig: const MobileApiConfig(
            baseUrl: 'https://api.quantify.example/api/v1',
          ),
          httpTransport: transport,
          clock: () => DateTime.utc(2026, 12, 14, 18, 0),
        ),
      );
      await session.signIn(idpHint: 'google');
      await tester.pumpAndSettle();

      Future<void> scrollToCenter(Finder target, {double delta = 140}) async {
        if (target.evaluate().isEmpty) {
          await tester.scrollUntilVisible(
            target,
            delta,
            scrollable: find.byType(Scrollable).first,
          );
        }
        final dy = tester.getCenter(target).dy;
        if (dy > 680 || dy < 140) {
          await tester.drag(
            find.byType(Scrollable).first,
            Offset(0, 420 - dy),
          );
          await tester.pumpAndSettle();
        }
      }

      // Badge count = 1 incoming friend request + 1 invited challenge = 2.
      expect(find.text('2'), findsOneWidget);

      // Verify Google OIDC profile sync was sent.
      final syncCall = transport.calls.firstWhere(
        (c) => c.method == 'PUT' && c.uri.path == '/api/v1/social/profile',
      );
      expect(syncCall.body?['displayName'], 'Alicia Google');
      expect(syncCall.body?['emailLookup'], 'alicia@example.com');
      expect(
        syncCall.body?['avatarDataUrl'],
        'https://lh3.googleusercontent.com/a/avatar=s256-c',
      );

      // Navigate to Amigos (Muro first).
      await tester.tap(find.text('Amigos'));
      await tester.pumpAndSettle();
      expect(find.text('Alicia Google'), findsOneWidget);
      expect(find.text('QC-ALICE1'), findsOneWidget);
      expect(find.text('Cuenta Google'), findsOneWidget);
      await scrollToCenter(find.text('8 días corriendo temprano'));
      expect(find.text('8 días corriendo temprano'), findsOneWidget);

      // React & comment on existing post, then publish a new post.
      await scrollToCenter(find.text('🔥 1'));
      await tester.tap(find.text('🔥 1'));
      await tester.pumpAndSettle();
      expect(find.text('🔥 2'), findsOneWidget);

      await scrollToCenter(find.byTooltip('Enviar comentario'));
      await tester.enterText(
        find.widgetWithText(TextField, 'Escribe un comentario…'),
        '¡Gran ritmo Carlos!',
      );
      await tester.tap(find.byTooltip('Enviar comentario'));
      await tester.pumpAndSettle();
      expect(find.text('Alicia Google: ¡Gran ritmo Carlos!'), findsOneWidget);

      await scrollToCenter(find.text('Publicar en el muro'));
      await tester.tap(find.text('Publicar en el muro'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField).at(0), 'Lectura nocturna');
      await tester.tap(find.text('Publicar ahora'));
      await tester.pumpAndSettle();
      expect(find.text('Lectura nocturna'), findsOneWidget);

      // Switch to Amigos sub-tab: search user, add by code, accept request, view friend profile & nudge.
      await scrollToCenter(find.text('Amigos (1)'));
      await tester.tap(find.text('Amigos (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Sofía Luna (QC-SOFIA9)'), findsOneWidget);

      await scrollToCenter(find.text('Aceptar'));
      await tester.tap(find.text('Aceptar'));
      await tester.pumpAndSettle();
      expect(find.text('Sofía Luna'), findsOneWidget);

      await scrollToCenter(find.text('Buscar'));
      await tester.enterText(
        find.widgetWithText(TextField, 'Buscar por nombre, correo o código'),
        'Mario',
      );
      await tester.tap(find.text('Buscar'));
      await tester.pumpAndSettle();
      expect(find.text('Mario Ruiz'), findsOneWidget);

      await scrollToCenter(find.text('Conectar'));
      await tester.tap(find.text('Conectar'));
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('SOLICITUDES ENVIADAS'));
      expect(find.text('SOLICITUDES ENVIADAS'), findsOneWidget);

      await scrollToCenter(find.text('Ver perfil').first);
      await tester.tap(find.text('Ver perfil').first);
      await tester.pumpAndSettle();
      expect(find.text('Correr 5 km'), findsOneWidget);
      final friendScrollable = find
          .byWidgetPredicate(
            (w) => w is Scrollable && w.axisDirection == AxisDirection.down,
          )
          .last;
      await tester.scrollUntilVisible(
        find.text('Enviar ánimo'),
        160,
        scrollable: friendScrollable,
      );
      final nudgeBtnDy = tester.getCenter(find.text('Enviar ánimo')).dy;
      if (nudgeBtnDy > 680 || nudgeBtnDy < 140) {
        await tester.drag(friendScrollable, Offset(0, 420 - nudgeBtnDy));
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text('Enviar ánimo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enviar'));
      await tester.pumpAndSettle();
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.byTooltip('Volver'),
        -200,
        scrollable: friendScrollable,
      );
      await tester.tap(find.byTooltip('Volver'));
      await tester.pumpAndSettle();

      // Switch to Retos sub-tab: accept invitation, log progress, and check Ranking.
      await scrollToCenter(find.text('Retos (1)'), delta: -160);
      await tester.tap(find.text('Retos (1)'));
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('Aceptar reto'));
      await tester.tap(find.text('Aceptar reto'));
      await tester.pumpAndSettle();

      await scrollToCenter(find.text('Registrar avance hoy'));
      await tester.tap(find.text('Registrar avance hoy'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Guardar'));
      await tester.pumpAndSettle();
      expect(find.text('1/7 d · 14%'), findsNWidgets(2));

      await scrollToCenter(find.text('Ranking'), delta: -160);
      await tester.tap(find.text('Ranking'));
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('Alicia Google (Tú)'));
      expect(find.text('Alicia Google (Tú)'), findsOneWidget);
      expect(find.text('480 pts'), findsOneWidget);

      // Edit banner/showcase in Perfil and create a shared habit.
      await tester.tap(find.text('Perfil'));
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('Tarjeta social y banner (QC-ALICE1)'));
      await tester.tap(find.text('Tarjeta social y banner (QC-ALICE1)'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Cumbre Esmeralda'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cumbre Esmeralda'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Guardar tarjeta social'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Guardar tarjeta social'));
      await tester.pumpAndSettle();
      expect(transport.selfProfile['bannerPreset'], 'emerald-peak');

      await tester.tap(find.text('Hoy'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Crear hábito'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Crear hábito'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextFormField).at(0), 'Leer 15 min');
      await tester.ensureVisible(find.text('Compartir avance con amigos'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Compartir avance con amigos'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Guardar hábito'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Guardar hábito'));
      await tester.pumpAndSettle();
      expect(transport.sharedHabitIds, contains('hab-1'));

      await tester.pumpWidget(const SizedBox.shrink());
      session.dispose();
    },
  );

  testWidgets('sincronización social reconoce cuenta Facebook OIDC', (
    tester,
  ) async {
    final session = MobileSession(
      config: const MobileIdentityConfig(
        issuer: 'https://identity.example/realms/quantify',
      ),
      appAuth: _SocialFakeAuth(
        name: 'Elena Facebook',
        email: 'elena@example.com',
        picture: 'https://graph.facebook.com/me/picture?type=large',
        provider: 'facebook',
      ),
    );
    addTearDown(session.dispose);
    final transport = _SocialFakeTransport();

    await tester.pumpWidget(
      MobilePrototypeApp(
        session: session,
        apiConfig: const MobileApiConfig(
          baseUrl: 'https://api.quantify.example/api/v1',
        ),
        httpTransport: transport,
      ),
    );
    await session.signIn(idpHint: 'facebook');
    await tester.pumpAndSettle();

    await tester.tap(find.text('Amigos'));
    await tester.pumpAndSettle();
    expect(find.text('Elena Facebook'), findsOneWidget);
    expect(find.text('Cuenta Facebook'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    session.dispose();
  });

  testWidgets(
    'red social completa: conexión por correo, medallas y muro de amigo, privacidad en Hoy y 320px',
    (tester) async {
      tester.view.physicalSize = const Size(320, 844);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

      final session = MobileSession(
        config: const MobileIdentityConfig(
          issuer: 'https://identity.example/realms/quantify',
        ),
        appAuth: _SocialFakeAuth(
          name: 'Alicia Google',
          email: 'alicia@example.com',
          picture: 'https://lh3.googleusercontent.com/a/avatar=s96-c',
          provider: 'google',
        ),
      );
      addTearDown(session.dispose);
      final transport = _SocialFakeTransport();
      transport.habits.add({
        'id': 'hab-quick-1',
        'name': 'Meditar 10 min',
        'targetValue': 10,
        'unit': 'min',
        'schedule': {
          'weekdays': [1, 2, 3, 4, 5, 6, 7],
          'effectiveFrom': '2026-12-01',
        },
        'timeZone': 'America/Mexico_City',
        'status': 'active',
        'version': 1,
        'createdAt': '2026-12-01T10:00:00Z',
        'updatedAt': '2026-12-01T10:00:00Z',
      });
      transport.nudges.add({
        'id': 'nudge-in-1',
        'senderId': '22222222-2222-4222-8222-222222222222',
        'senderName': 'Carlos Vega',
        'senderAvatarDataUrl': null,
        'recipientId': '11111111-1111-4111-8111-111111111111',
        'recipientName': 'Alicia Google',
        'challengeId': null,
        'message': '¡A darle hoy!',
        'createdAt': '2026-12-14T18:00:00.000Z',
      });

      await tester.pumpWidget(
        MobilePrototypeApp(
          session: session,
          apiConfig: const MobileApiConfig(
            baseUrl: 'https://api.quantify.example/api/v1',
          ),
          httpTransport: transport,
          clock: () => DateTime.utc(2026, 12, 14, 18, 0),
        ),
      );
      await session.signIn(idpHint: 'google');
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);

      Future<void> scrollToCenter(Finder target, {double delta = 160}) async {
        final scrollable = find
            .byWidgetPredicate(
              (w) => w is Scrollable && w.axisDirection == AxisDirection.down,
            )
            .last;
        if (target.evaluate().isEmpty) {
          await tester.scrollUntilVisible(target, delta, scrollable: scrollable);
        }
        await Scrollable.ensureVisible(
          tester.element(target.first),
          alignment: 0.5,
        );
        await tester.pumpAndSettle();
      }

      // One-tap habit privacy toggle directly on TodayPage HabitTile.
      final privacyBtn = find.byTooltip('Privacidad social del hábito');
      await scrollToCenter(privacyBtn);
      await tester.tap(privacyBtn);
      await tester.pumpAndSettle();
      expect(transport.sharedHabitIds, contains('hab-quick-1'));

      // Navigate to Amigos at 320px / 200% text scale and dismiss nudge banner.
      await tester.tap(find.text('Amigos'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await scrollToCenter(find.text('¡A darle hoy!'));
      expect(find.text('¡A darle hoy!'), findsOneWidget);
      await scrollToCenter(find.byTooltip('Ocultar aviso de ánimo'));
      await tester.tap(find.byTooltip('Ocultar aviso de ánimo'));
      await tester.pumpAndSettle();

      // Connect by email address via 'query'.
      await scrollToCenter(find.text('Amigos (1)'));
      await tester.tap(find.text('Amigos (1)'));
      await tester.pumpAndSettle();
      await scrollToCenter(
        find.widgetWithText(TextField, 'Código QC-XXXXXX o correo'),
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Código QC-XXXXXX o correo'),
        'mario@example.com',
      );
      await scrollToCenter(find.text('Agregar'));
      await tester.tap(find.text('Agregar'));
      await tester.pumpAndSettle();
      final emailReq = transport.calls.lastWhere(
        (c) => c.method == 'POST' && c.uri.path == '/api/v1/social/friends/requests',
      );
      expect(emailReq.body?['query'], 'mario@example.com');

      // Open friend profile and verify unlockedBadges + recentPosts.
      await scrollToCenter(find.text('Ver perfil').first);
      await tester.tap(find.text('Ver perfil').first);
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('COLECCIÓN DE MEDALLAS (2)'));
      expect(find.text('COLECCIÓN DE MEDALLAS (2)'), findsOneWidget);
      await scrollToCenter(find.text('PUBLICACIONES RECIENTES'));
      expect(find.text('PUBLICACIONES RECIENTES'), findsOneWidget);
      await scrollToCenter(find.text('8 días corriendo temprano'));
      expect(find.text('8 días corriendo temprano'), findsOneWidget);
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
      session.dispose();
    },
  );

  test('FacebookSharePayload genera diálogo oficial seguro sin datos privados', () {
    final payload = FacebookSharePayload.fromPost(
      kind: 'streak',
      title: '14 días de lectura',
      body: 'Manteniendo constancia nocturna',
      habitName: 'Lectura',
      metricLabel: '20/20 min',
      baseUrl: 'https://web-production-eb67217f.up.railway.app/',
    );
    expect(payload.sharerUri.scheme, 'https');
    expect(payload.sharerUri.host, 'www.facebook.com');
    expect(payload.sharerUri.path, '/sharer/sharer.php');
    expect(
      payload.sharerUri.queryParameters['u'],
      'https://web-production-eb67217f.up.railway.app/',
    );
    final quote = payload.sharerUri.queryParameters['quote']!;
    expect(quote, contains('14 días de lectura'));
    expect(quote, contains('Hábito: Lectura'));
    expect(quote, contains('20/20 min'));
    expect(quote, contains('#QuantifyCore'));
    expect(quote, isNot(contains('@')));
  });

  testWidgets(
    'permite compartir publicación en Facebook al publicar y desde tarjeta del muro (320px)',
    (tester) async {
      tester.view.physicalSize = const Size(320, 844);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

      final sharedPayloads = <FacebookSharePayload>[];
      FacebookShareService.testOverride = (payload) async {
        sharedPayloads.add(payload);
        return FacebookShareResult.opened;
      };
      addTearDown(() => FacebookShareService.testOverride = null);

      final session = MobileSession(
        config: const MobileIdentityConfig(
          issuer: 'https://identity.example/realms/quantify',
        ),
        appAuth: _SocialFakeAuth(
          name: 'Alicia Google',
          email: 'alicia@example.com',
          picture: 'https://lh3.googleusercontent.com/a/avatar=s96-c',
          provider: 'google',
        ),
      );
      addTearDown(session.dispose);
      final transport = _SocialFakeTransport();

      await tester.pumpWidget(
        MobilePrototypeApp(
          session: session,
          apiConfig: const MobileApiConfig(
            baseUrl: 'https://api.quantify.example/api/v1',
          ),
          httpTransport: transport,
          clock: () => DateTime.utc(2026, 12, 14, 18, 0),
        ),
      );
      await session.signIn(idpHint: 'google');
      await tester.pumpAndSettle();

      Future<void> scrollToCenter(Finder target, {double delta = 160}) async {
        final scrollable = find
            .byWidgetPredicate(
              (w) => w is Scrollable && w.axisDirection == AxisDirection.down,
            )
            .last;
        if (target.evaluate().isEmpty) {
          await tester.scrollUntilVisible(target, delta, scrollable: scrollable);
        }
        await Scrollable.ensureVisible(
          tester.element(target.first),
          alignment: 0.5,
        );
        await tester.pumpAndSettle();
      }

      await tester.tap(find.text('Amigos'));
      await tester.pumpAndSettle();

      // 1. Share an existing feed card to Facebook.
      await scrollToCenter(find.text('Compartir en Facebook'));
      await tester.tap(find.text('Compartir en Facebook').first);
      await tester.pumpAndSettle();
      expect(sharedPayloads, hasLength(1));
      expect(sharedPayloads.last.title, '8 días corriendo temprano');
      expect(tester.takeException(), isNull);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();

      // 2. Publish a new post with "También compartir en Facebook" enabled.
      await scrollToCenter(find.text('Publicar en el muro'), delta: -160);
      await tester.tap(find.text('Publicar en el muro'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextFormField).at(0),
        'Meta semanal cumplida',
      );
      await scrollToCenter(find.text('También compartir en Facebook'));
      await tester.tap(find.text('También compartir en Facebook'));
      await tester.pumpAndSettle();
      await scrollToCenter(find.text('Publicar ahora'));
      await tester.tap(find.text('Publicar ahora'));
      await tester.pumpAndSettle();

      expect(find.text('Meta semanal cumplida'), findsOneWidget);
      expect(sharedPayloads, hasLength(2));
      expect(sharedPayloads.last.title, 'Meta semanal cumplida');
      expect(sharedPayloads.last.caption, contains('#QuantifyCore'));
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(const SizedBox.shrink());
      session.dispose();
    },
  );
}
