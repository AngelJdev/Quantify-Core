import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api/mobile_api.dart';
import '../identity/mobile_session.dart';

import 'auth_animations.dart';
import 'design.dart';
import 'facebook_share.dart';
import 'generated_tokens.dart';
import 'pages.dart';
import 'state.dart';

const Color _facebookBlue = Color(0xFF1877F2);

Future<void> _handleFacebookShare(
  ScaffoldMessengerState messenger,
  FacebookSharePayload payload,
) async {
  HapticFeedback.lightImpact();
  final result = await FacebookShareService.share(payload);
  final message = switch (result) {
    FacebookShareResult.opened =>
      'Abriendo Facebook… También copiamos el texto por si deseas pegarlo.',
    FacebookShareResult.copiedOnly =>
      'Texto copiado al portapapeles para compartir en Facebook.',
    FacebookShareResult.failed =>
      'No se pudo abrir Facebook. El texto quedó copiado.',
  };
  messenger.showSnackBar(SnackBar(content: Text(message)));
}

@immutable
class SocialBannerPreset {
  const SocialBannerPreset({
    required this.id,
    required this.label,
    required this.colors,
    required this.accent,
  });

  final String id;
  final String label;
  final List<Color> colors;
  final Color accent;
}

const List<SocialBannerPreset> socialBannerPresets = [
  SocialBannerPreset(
    id: 'aurora-obsidian',
    label: 'Aurora Obsidiana',
    colors: [Color(0xFF0B132B), Color(0xFF162447), Color(0xFF1F4068)],
    accent: Color(0xFF38BDF8),
  ),
  SocialBannerPreset(
    id: 'laser-cobalt',
    label: 'Cobalto Láser',
    colors: [Color(0xFF07142B), Color(0xFF102A5C), Color(0xFF1D4ED8)],
    accent: Color(0xFF60A5FA),
  ),
  SocialBannerPreset(
    id: 'emerald-peak',
    label: 'Cumbre Esmeralda',
    colors: [Color(0xFF05221A), Color(0xFF064E3B), Color(0xFF0F766E)],
    accent: Color(0xFF34D399),
  ),
  SocialBannerPreset(
    id: 'cyber-horizon',
    label: 'Horizonte Violeta',
    colors: [Color(0xFF160C2E), Color(0xFF2E1065), Color(0xFF4C1D95)],
    accent: Color(0xFFA78BFA),
  ),
  SocialBannerPreset(
    id: 'sunset-focus',
    label: 'Ámbar Enfoque',
    colors: [Color(0xFF1F1206), Color(0xFF451A03), Color(0xFF92400E)],
    accent: Color(0xFFFBBF24),
  ),
];

SocialBannerPreset socialBannerById(String? id) {
  for (final preset in socialBannerPresets) {
    if (preset.id == id) return preset;
  }
  return socialBannerPresets.first;
}

const List<ApiSocialBadge> availableSocialBadges = [
  ApiSocialBadge(id: 'streak-7', title: 'Semana imparable', icon: 'tendencia'),
  ApiSocialBadge(id: 'consistency-30', title: 'Constancia 30d', icon: 'confirmado'),
  ApiSocialBadge(id: 'first-habit', title: 'Primer hábito', icon: 'habitos'),
  ApiSocialBadge(id: 'social-team', title: 'Red activa', icon: 'amigos'),
  ApiSocialBadge(id: 'challenge-win', title: 'Reto superado', icon: 'trofeo'),
  ApiSocialBadge(id: 'early-bird', title: 'Madrugador', icon: 'fuego'),
];

const List<({String key, String emoji, String label})> _reactionItems = [
  (key: 'fire', emoji: '🔥', label: 'Fuego'),
  (key: 'clap', emoji: '👏', label: 'Aplauso'),
  (key: 'trophy', emoji: '🏆', label: 'Victoria'),
  (key: 'muscle', emoji: '💪', label: 'Fuerza'),
];

String _formatRelativeDate(String iso) {
  final parsed = DateTime.tryParse(iso);
  if (parsed == null) return 'Reciente';
  final diff = DateTime.now().toUtc().difference(parsed.toUtc());
  if (diff.inMinutes < 1) return 'Ahora mismo';
  if (diff.inMinutes < 60) return 'Hace ${diff.inMinutes} min';
  if (diff.inHours < 24) return 'Hace ${diff.inHours} h';
  final d = parsed.toLocal();
  final day = d.day.toString().padLeft(2, '0');
  final month = d.month.toString().padLeft(2, '0');
  return '$day/$month';
}

Uint8List? _decodeDataImageUri(String? raw) {
  if (raw == null) return null;
  final trimmed = raw.trim();
  final comma = trimmed.indexOf(',');
  if (!trimmed.startsWith('data:image/') || comma < 0) return null;
  try {
    return base64Decode(trimmed.substring(comma + 1));
  } catch (_) {
    return null;
  }
}

BoxDecoration _socialBannerDecoration(
  SocialBannerPreset banner, {
  String? customBannerUrl,
  BorderRadius borderRadius = const BorderRadius.vertical(
    top: Radius.circular(MobileTokens.surfaceRadius),
  ),
}) {
  final bytes = _decodeDataImageUri(customBannerUrl);
  if (bytes != null) {
    return BoxDecoration(
      borderRadius: borderRadius,
      image: DecorationImage(
        image: MemoryImage(bytes),
        fit: BoxFit.cover,
        colorFilter: ColorFilter.mode(
          Colors.black.withValues(alpha: 0.42),
          BlendMode.darken,
        ),
      ),
    );
  }
  return BoxDecoration(
    borderRadius: borderRadius,
    gradient: LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: banner.colors,
    ),
  );
}

class SocialAvatar extends StatelessWidget {
  const SocialAvatar({
    super.key,
    required this.name,
    this.avatarUrl,
    this.size = 44,
    this.accent,
  });

  final String name;
  final String? avatarUrl;
  final double size;
  final Color? accent;

  String get _initials {
    final parts = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return 'Q';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts[1][0]}'.toUpperCase();
  }

  Uint8List? _decodeDataUri(String raw) {
    final comma = raw.indexOf(',');
    if (!raw.startsWith('data:image/') || comma < 0) return null;
    try {
      return base64Decode(raw.substring(comma + 1));
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final borderColor = accent ?? context.color('icon');
    Widget fallback() => Center(
      child: Text(
        _initials,
        style: TextStyle(
          fontSize: size * 0.36,
          fontWeight: FontWeight.w700,
          color: borderColor,
        ),
      ),
    );

    Widget inner;
    final raw = avatarUrl?.trim();
    if (raw != null && raw.startsWith('data:image/')) {
      final bytes = _decodeDataUri(raw);
      inner = bytes != null
          ? ClipOval(
              child: Image.memory(
                bytes,
                width: size,
                height: size,
                fit: BoxFit.cover,
                errorBuilder: (context, error, stackTrace) => fallback(),
              ),
            )
          : fallback();
    } else if (raw != null &&
        raw.startsWith('https://') &&
        !MobileSession.isTestBinding) {
      inner = ClipOval(
        child: Image.network(
          raw,
          width: size,
          height: size,
          fit: BoxFit.cover,
          errorBuilder: (context, error, stackTrace) => fallback(),
        ),
      );
    } else {
      inner = fallback();
    }

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: borderColor.withValues(alpha: 0.16),
        border: Border.all(
          color: borderColor.withValues(alpha: 0.6),
          width: 1.5,
        ),
      ),
      child: inner,
    );
  }
}

enum _SocialSection { feed, friends, challenges, leaderboard }

class FriendsPage extends StatefulWidget {
  const FriendsPage({super.key});

  @override
  State<FriendsPage> createState() => _FriendsPageState();
}

class _FriendsPageState extends State<FriendsPage> {
  _SocialSection _section = _SocialSection.feed;

  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.of(context);
    if (!model.isConnected) {
      return PageContent(
        children: [
          const Eyebrow('Comunidad Quantify'),
          const SizedBox(height: 12),
          const SectionTitle('Conecta con tus amigos.'),
          const SizedBox(height: 24),
          LiquidSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.people_outline_rounded,
                  color: context.color('icon'),
                  size: 36,
                ),
                const SizedBox(height: 20),
                Text(
                  model.apiConfigured
                      ? 'Inicia sesión para usar Amigos y retos.'
                      : 'Red social disponible solo con cuenta conectada.',
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  model.apiConfigured
                      ? 'Conecta tu cuenta de Keycloak, Google o Facebook para buscar amigos por código QC, compartir hábitos opcionalmente, competir en retos diarios y publicar en el muro real.'
                      : 'La red social no utiliza datos de ejemplo ni modo demo. Conecta Quantify API e inicia sesión con Keycloak, Google o Facebook para usar Amigos y retos.',
                  style: const TextStyle(height: 1.7),
                ),
                const SizedBox(height: 24),
                FilledButton.icon(
                  onPressed: () =>
                      showLoginSlidePage(context, const AccessPreview()),
                  icon: const Icon(Icons.login_rounded),
                  label: const Text('Iniciar sesión o crear cuenta'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const DemoNote(),
        ],
      );
    }

    final overview = model.socialOverview;
    final incomingCount = overview?.incomingRequests.length ?? 0;
    final challengeInvites =
        overview?.challenges
            .where((c) => c.status == 'active' && c.myStatus == 'invited')
            .length ??
        0;

    return PageContent(
      children: [
        const Eyebrow('Red social · PostgreSQL'),
        const SizedBox(height: 12),
        const SectionTitle(
          'Amigos y retos.',
          subtitle:
              'Comparte solo los hábitos que autorices, impulsa a tu red y compite en retos diarios.',
        ),
        const SizedBox(height: 20),
        if (model.socialLoading || model.socialBusy)
          const Padding(
            padding: EdgeInsets.only(bottom: 14),
            child: LinearProgressIndicator(),
          ),
        if (model.socialError != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: LiquidSurface(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      model.socialError!,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        height: 1.5,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: model.refreshSocial,
                    icon: const Icon(Icons.refresh_rounded),
                    label: const Text('Reintentar'),
                  ),
                ],
              ),
            ),
          ),
        if (overview == null)
          LiquidSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Sincronizando tu perfil social…',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: model.refreshSocial,
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Cargar ahora'),
                ),
              ],
            ),
          )
        else ...[
          if (model.activeNudgeAlert case final alert?) ...[
            _ActiveNudgeBanner(
              nudge: alert,
              onDismiss: () => model.dismissNudge(alert.id),
              onReply: () => _showNudgeDialog(
                context,
                model,
                recipientId: alert.senderId,
                recipientName: alert.senderName,
                challengeId: alert.challengeId,
              ),
            ),
            const SizedBox(height: 16),
          ],
          _MySocialCard(
            profile: overview.profile,
            providerLabel: model.connectedProviderLabel ?? 'Keycloak',
            onRefresh: model.refreshSocial,
            onEdit: () => showPrototypePage(
              context,
              SocialProfileEditorPage(profile: overview.profile),
            ),
          ),
          if (overview.nudges.isNotEmpty) ...[
            const SizedBox(height: 16),
            _RecentNudgesCard(nudges: overview.nudges),
          ],
          const SizedBox(height: 20),
          LiquidSegmentedControl<_SocialSection>(
            segments: [
              (value: _SocialSection.feed, label: 'Muro', icon: null),
              (
                value: _SocialSection.friends,
                label: incomingCount > 0 ? 'Amigos ($incomingCount)' : 'Amigos',
                icon: null,
              ),
              (
                value: _SocialSection.challenges,
                label: challengeInvites > 0
                    ? 'Retos ($challengeInvites)'
                    : 'Retos',
                icon: null,
              ),
              (
                value: _SocialSection.leaderboard,
                label: 'Ranking',
                icon: null,
              ),
            ],
            selected: _section,
            onChanged: (value) => setState(() => _section = value),
          ),
          const SizedBox(height: 20),
          switch (_section) {
            _SocialSection.feed => _FeedSection(
              posts: overview.feed,
              model: model,
            ),
            _SocialSection.friends => _FriendsSection(
              overview: overview,
              model: model,
            ),
            _SocialSection.challenges => _ChallengesSection(
              overview: overview,
              model: model,
            ),
            _SocialSection.leaderboard => _LeaderboardSection(
              entries: overview.leaderboard,
            ),
          },
        ],
        const SizedBox(height: 18),
        const DemoNote(),
      ],
    );
  }
}

class _MySocialCard extends StatelessWidget {
  const _MySocialCard({
    required this.profile,
    required this.providerLabel,
    required this.onRefresh,
    required this.onEdit,
  });

  final ApiSocialProfileCard profile;
  final String providerLabel;
  final VoidCallback onRefresh;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final banner = socialBannerById(profile.bannerPreset);
    return LiquidSurface(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: _socialBannerDecoration(
              banner,
              customBannerUrl: profile.bannerCustomUrl,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SocialAvatar(
                      name: profile.displayName,
                      avatarUrl: profile.avatarDataUrl,
                      size: 52,
                      accent: banner.accent,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            profile.displayName,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 18,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.14),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Text(
                                  profile.friendCode,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                              ),
                              Text(
                                'Cuenta $providerLabel',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.85),
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  profile.bio,
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.92),
                    height: 1.45,
                  ),
                ),
                if (profile.occupation.isNotEmpty ||
                    profile.institution.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(
                    [
                      if (profile.occupation.isNotEmpty) profile.occupation,
                      if (profile.institution.isNotEmpty) profile.institution,
                    ].join(' · '),
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.78),
                      fontSize: 12,
                    ),
                  ),
                ],
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    LiquidPillBadge(
                      label: 'Nivel ${profile.level}',
                      icon: Icons.bolt_rounded,
                      tint: banner.accent,
                    ),
                    LiquidPillBadge(
                      label: '${profile.xp} XP',
                      icon: Icons.auto_awesome_rounded,
                    ),
                    LiquidPillBadge(
                      label: 'Racha ${profile.bestStreak} d',
                      icon: Icons.local_fire_department_rounded,
                      tint: MobileTokens.amber,
                    ),
                    LiquidPillBadge(
                      label: '${profile.achievementsCount} logros',
                      icon: Icons.emoji_events_outlined,
                      tint: MobileTokens.emerald,
                    ),
                  ],
                ),
                if (profile.showcaseBadges.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      for (final badge in profile.showcaseBadges)
                        LiquidPillBadge(
                          label: badge.title,
                          icon: Icons.verified_rounded,
                          tint: banner.accent,
                        ),
                    ],
                  ),
                ],
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton.icon(
                      onPressed: () async {
                        await Clipboard.setData(
                          ClipboardData(text: profile.friendCode),
                        );
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              'Código ${profile.friendCode} copiado.',
                            ),
                          ),
                        );
                      },
                      icon: const Icon(Icons.copy_rounded, size: 18),
                      label: const Text('Copiar código'),
                    ),
                    OutlinedButton.icon(
                      onPressed: onEdit,
                      icon: const Icon(Icons.edit_outlined, size: 18),
                      label: const Text('Editar tarjeta'),
                    ),
                    IconButton(
                      onPressed: onRefresh,
                      tooltip: 'Actualizar red social',
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ActiveNudgeBanner extends StatelessWidget {
  const _ActiveNudgeBanner({
    required this.nudge,
    required this.onDismiss,
    required this.onReply,
  });

  final ApiSocialNudge nudge;
  final VoidCallback onDismiss;
  final VoidCallback onReply;

  @override
  Widget build(BuildContext context) => LiquidSurface(
    tint: MobileTokens.amber,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            SocialAvatar(
              name: nudge.senderName,
              avatarUrl: nudge.senderAvatarDataUrl,
              size: 36,
              accent: MobileTokens.amber,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Eyebrow('Ánimo recibido'),
                  Text(
                    '${nudge.senderName} · ${_formatRelativeDate(nudge.createdAt)}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              onPressed: onDismiss,
              tooltip: 'Ocultar aviso de ánimo',
              icon: const Icon(Icons.close_rounded, size: 18),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text(nudge.message, style: const TextStyle(height: 1.45)),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: onReply,
          icon: const Icon(Icons.bolt_rounded, size: 16),
          label: const Text('Devolver ánimo'),
        ),
      ],
    ),
  );
}

class _RecentNudgesCard extends StatelessWidget {
  const _RecentNudgesCard({required this.nudges});
  final List<ApiSocialNudge> nudges;

  @override
  Widget build(BuildContext context) => LiquidSurface(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Eyebrow('Ánimos recibidos'),
        const SizedBox(height: 10),
        for (final nudge in nudges.take(3))
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SocialAvatar(
                  name: nudge.senderName,
                  avatarUrl: nudge.senderAvatarDataUrl,
                  size: 30,
                  accent: MobileTokens.amber,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${nudge.senderName}: ${nudge.message}',
                        style: const TextStyle(height: 1.4),
                      ),
                      Text(
                        _formatRelativeDate(nudge.createdAt),
                        style: TextStyle(
                          fontSize: 11,
                          color: context.color('muted'),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    ),
  );
}

class _FeedSection extends StatelessWidget {
  const _FeedSection({required this.posts, required this.model});
  final List<ApiSocialFeedPost> posts;
  final PrototypeModel model;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      FilledButton.icon(
        onPressed: model.socialBusy
            ? null
            : () => showPrototypePage(context, const PublishPostPage()),
        icon: const Icon(Icons.campaign_outlined),
        label: const Text('Publicar en el muro'),
      ),
      const SizedBox(height: 16),
      if (posts.isEmpty)
        const LiquidSurface(
          child: Text(
            'Aún no hay publicaciones en tu red. Comparte un avance o conecta con un amigo.',
            style: TextStyle(height: 1.6),
          ),
        )
      else
        for (final post in posts) ...[
          _FeedPostCard(post: post, model: model),
          const SizedBox(height: 14),
        ],
    ],
  );
}

class _FeedPostCard extends StatefulWidget {
  const _FeedPostCard({required this.post, required this.model});
  final ApiSocialFeedPost post;
  final PrototypeModel model;

  @override
  State<_FeedPostCard> createState() => _FeedPostCardState();
}

class _FeedPostCardState extends State<_FeedPostCard> {
  final _commentController = TextEditingController();

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  String _kindLabel(String kind) => switch (kind) {
    'streak' => 'Racha',
    'achievement' => 'Logro',
    'challenge_created' => 'Nuevo reto',
    'challenge_won' => 'Reto ganado',
    'challenge_progress' => 'Avance reto',
    _ => 'Avance',
  };

  @override
  Widget build(BuildContext context) {
    final post = widget.post;
    final banner = socialBannerById(post.authorBannerPreset);
    return LiquidSurface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => showPrototypePage(
              context,
              FriendProfilePage(userId: post.authorId),
            ),
            child: Row(
              children: [
                SocialAvatar(
                  name: post.authorName,
                  avatarUrl: post.authorAvatarDataUrl,
                  size: 38,
                  accent: banner.accent,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        post.authorName,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      Text(
                        'Nivel ${post.authorLevel} · ${_kindLabel(post.kind)} · ${_formatRelativeDate(post.createdAt)}',
                        style: TextStyle(
                          fontSize: 12,
                          color: context.color('muted'),
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  size: 18,
                  color: context.color('muted'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            post.title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          if (post.body.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(post.body, style: const TextStyle(height: 1.5)),
          ],
          if (post.imageDataUrl != null && post.imageDataUrl!.isNotEmpty) ...[
            const SizedBox(height: 10),
            _SocialPostImage(rawUrl: post.imageDataUrl!),
          ],
          if (post.habitName != null || post.metricLabel != null) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: [
                if (post.habitName != null)
                  LiquidPillBadge(
                    label: post.habitName!,
                    icon: Icons.check_circle_outline_rounded,
                  ),
                if (post.metricLabel != null)
                  LiquidPillBadge(
                    label: post.metricLabel!,
                    icon: Icons.trending_up_rounded,
                    tint: banner.accent,
                  ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final r in _reactionItems)
                FilterChip(
                  selected: post.myReaction == r.key,
                  label: Text('${r.emoji} ${post.reactionCounts[r.key] ?? 0}'),
                  tooltip: r.label,
                  onSelected: widget.model.socialBusy
                      ? null
                      : (_) => widget.model.toggleReaction(post.id, r.key),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerLeft,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: _facebookBlue.withValues(alpha: 0.45)),
                foregroundColor: Theme.of(context).brightness == Brightness.dark
                    ? const Color(0xFF60A5FA)
                    : _facebookBlue,
              ),
              onPressed: () {
                final messenger = ScaffoldMessenger.of(context);
                final payload = FacebookSharePayload.fromPost(
                  title: post.title,
                  body: post.body,
                  habitName: post.habitName,
                  metricLabel: post.metricLabel,
                  kind: post.kind,
                );
                _handleFacebookShare(messenger, payload);
              },
              icon: const Icon(Icons.facebook_rounded, size: 18),
              label: const Text('Compartir en Facebook'),
            ),
          ),
          if (post.comments.isNotEmpty) ...[
            const SizedBox(height: 12),
            const Divider(),
            const SizedBox(height: 8),
            for (final comment in post.comments)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SocialAvatar(
                      name: comment.authorName,
                      avatarUrl: comment.authorAvatarDataUrl,
                      size: 24,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${comment.authorName}: ${comment.body}',
                            style: const TextStyle(fontSize: 13, height: 1.4),
                          ),
                          Text(
                            _formatRelativeDate(comment.createdAt),
                            style: TextStyle(
                              fontSize: 10,
                              color: context.color('muted'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
          ],
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _commentController,
                  maxLength: 280,
                  decoration: const InputDecoration(
                    hintText: 'Escribe un comentario…',
                    counterText: '',
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton.filled(
                onPressed: widget.model.socialBusy
                    ? null
                    : () async {
                        final text = _commentController.text.trim();
                        if (text.isEmpty) return;
                        final ok = await widget.model.commentOnPost(
                          post.id,
                          text,
                        );
                        if (ok && mounted) _commentController.clear();
                      },
                tooltip: 'Enviar comentario',
                icon: const Icon(Icons.send_rounded),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SocialPostImage extends StatelessWidget {
  const _SocialPostImage({required this.rawUrl});
  final String rawUrl;

  @override
  Widget build(BuildContext context) {
    final bytes = _decodeDataImageUri(rawUrl);
    Widget? image;
    if (bytes != null) {
      image = Image.memory(bytes, fit: BoxFit.cover, height: 180, width: double.infinity);
    } else if (rawUrl.startsWith('https://') && !MobileSession.isTestBinding) {
      image = Image.network(
        rawUrl,
        fit: BoxFit.cover,
        height: 180,
        width: double.infinity,
        errorBuilder: (_, _, _) => const SizedBox.shrink(),
      );
    }
    if (image == null) return const SizedBox.shrink();
    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: image,
    );
  }
}

class PublishPostPage extends StatefulWidget {
  const PublishPostPage({
    super.key,
    this.initialHabitName,
    this.initialTitle,
    this.initialMetric,
  });

  final String? initialHabitName;
  final String? initialTitle;
  final String? initialMetric;

  @override
  State<PublishPostPage> createState() => _PublishPostPageState();
}

class _PublishPostPageState extends State<PublishPostPage> {
  final _form = GlobalKey<FormState>();
  late final _title = TextEditingController(text: widget.initialTitle ?? '');
  final _body = TextEditingController();
  late final _metric = TextEditingController(text: widget.initialMetric ?? '');
  String _kind = 'checkin';
  late String? _selectedHabitName = widget.initialHabitName;
  bool _shareToFacebook = false;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    _metric.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.of(context);
    final activeHabits = model.habits.where((h) => !h.archived).toList();
    return DetailPage(
      title: 'Publicar en el muro',
      children: [
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Tipo de publicación',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final item in const [
                    ('checkin', 'Avance'),
                    ('streak', 'Racha'),
                    ('achievement', 'Logro'),
                  ])
                    ChoiceChip(
                      label: Text(item.$2),
                      selected: _kind == item.$1,
                      onSelected: (_) => setState(() => _kind = item.$1),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _title,
                maxLength: 120,
                decoration: const InputDecoration(labelText: 'Título'),
                validator: (value) => (value?.trim().isEmpty ?? true)
                    ? 'Escribe un título para tu publicación.'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _body,
                maxLength: 320,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Mensaje o nota (opcional)',
                ),
              ),
              if (activeHabits.isNotEmpty) ...[
                const SizedBox(height: 12),
                const Eyebrow('Autocompletar desde hábito'),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final h in activeHabits.take(4))
                      ActionChip(
                        avatar: Icon(h.icon, size: 15),
                        label: Text(h.name),
                        onPressed: () {
                          setState(() {
                            _selectedHabitName = h.name;
                            _title.text = h.progress >= 1
                                ? 'Completé ${h.name} hoy'
                                : 'Avance en ${h.name}';
                            _metric.text =
                                '${amount(h.value)}/${amount(h.target)} ${h.unit}';
                          });
                        },
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: activeHabits.any((h) => h.name == _selectedHabitName)
                      ? _selectedHabitName
                      : null,
                  decoration: const InputDecoration(
                    labelText: 'Hábito relacionado (opcional)',
                  ),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('Ninguno'),
                    ),
                    for (final h in activeHabits)
                      DropdownMenuItem<String?>(
                        value: h.name,
                        child: Text(h.name, overflow: TextOverflow.ellipsis),
                      ),
                  ],
                  onChanged: (val) => setState(() => _selectedHabitName = val),
                ),
              ],
              const SizedBox(height: 12),
              TextFormField(
                controller: _metric,
                maxLength: 80,
                decoration: const InputDecoration(
                  labelText: 'Etiqueta de métrica (ej. 5 días seguidos)',
                ),
              ),
              const SizedBox(height: 16),
              LiquidSurface(
                padding: EdgeInsets.zero,
                tint: _facebookBlue,
                child: SwitchListTile.adaptive(
                  secondary: const Icon(
                    Icons.facebook_rounded,
                    color: _facebookBlue,
                  ),
                  title: const Text('También compartir en Facebook'),
                  subtitle: const Text(
                    'Abre Facebook al publicar en tu muro (texto copiado como respaldo).',
                  ),
                  value: _shareToFacebook,
                  onChanged: model.socialBusy
                      ? null
                      : (val) => setState(() => _shareToFacebook = val),
                ),
              ),
              const SizedBox(height: 20),
              FilledButton.icon(
                onPressed: model.socialBusy
                    ? null
                    : () async {
                        if (!_form.currentState!.validate()) return;
                        final messenger = ScaffoldMessenger.of(context);
                        final payload = _shareToFacebook
                            ? FacebookSharePayload.fromPost(
                                title: _title.text,
                                body: _body.text,
                                habitName: _selectedHabitName,
                                metricLabel: _metric.text,
                                kind: _kind,
                              )
                            : null;
                        final ok = await model.publishPost(
                          kind: _kind,
                          title: _title.text,
                          body: _body.text,
                          habitName: _selectedHabitName,
                          metricLabel: _metric.text,
                        );
                        if (!context.mounted) return;
                        if (ok) {
                          Navigator.pop(context);
                          if (payload != null) {
                            await _handleFacebookShare(messenger, payload);
                          }
                        } else if (model.socialError != null) {
                          messenger.showSnackBar(
                            SnackBar(content: Text(model.socialError!)),
                          );
                        }
                      },
                icon: const Icon(Icons.send_rounded),
                label: const Text('Publicar ahora'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _FriendsSection extends StatefulWidget {
  const _FriendsSection({required this.overview, required this.model});
  final ApiSocialOverview overview;
  final PrototypeModel model;

  @override
  State<_FriendsSection> createState() => _FriendsSectionState();
}

class _FriendsSectionState extends State<_FriendsSection> {
  final _codeController = TextEditingController();
  final _searchController = TextEditingController();

  @override
  void dispose() {
    _codeController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final model = widget.model;
    final overview = widget.overview;
    final narrow =
        MediaQuery.sizeOf(context).width < 360 ||
        MediaQuery.textScalerOf(context).scale(14) > 20;
    final codeField = TextField(
      controller: _codeController,
      decoration: const InputDecoration(
        labelText: 'Código QC-XXXXXX o correo',
      ),
    );
    final codeButton = FilledButton(
      onPressed: model.socialBusy
          ? null
          : () async {
              final code = _codeController.text.trim();
              if (code.isEmpty) return;
              final messenger = ScaffoldMessenger.of(context);
              final ok = await model.sendFriendRequestByCodeOrId(
                friendCode: code,
              );
              if (ok && mounted) {
                _codeController.clear();
                messenger.showSnackBar(
                  const SnackBar(
                    content: Text('Solicitud enviada.'),
                  ),
                );
              }
            },
      child: const Text('Agregar'),
    );
    final searchField = TextField(
      controller: _searchController,
      decoration: const InputDecoration(
        labelText: 'Buscar por nombre, correo o código',
      ),
    );
    final searchButton = OutlinedButton(
      onPressed: model.socialSearching
          ? null
          : () => model.searchUsers(_searchController.text),
      child: const Text('Buscar'),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LiquidSurface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Conectar por código o búsqueda',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 12),
              if (narrow) ...[
                codeField,
                const SizedBox(height: 8),
                SizedBox(width: double.infinity, child: codeButton),
              ] else
                Row(
                  children: [
                    Expanded(child: codeField),
                    const SizedBox(width: 8),
                    codeButton,
                  ],
                ),
              const SizedBox(height: 14),
              if (narrow) ...[
                searchField,
                const SizedBox(height: 8),
                SizedBox(width: double.infinity, child: searchButton),
              ] else
                Row(
                  children: [
                    Expanded(child: searchField),
                    const SizedBox(width: 8),
                    searchButton,
                  ],
                ),
              if (model.socialSearching)
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: LinearProgressIndicator(),
                ),
              if (model.socialSearchResults.isNotEmpty) ...[
                const SizedBox(height: 14),
                for (final user in model.socialSearchResults)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () => showPrototypePage(
                        context,
                        FriendProfilePage(
                          userId: user.id,
                          initialCard: user,
                        ),
                      ),
                      child: Wrap(
                        spacing: 10,
                        runSpacing: 8,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              SocialAvatar(
                                name: user.displayName,
                                avatarUrl: user.avatarDataUrl,
                                size: 38,
                              ),
                              const SizedBox(width: 10),
                              Flexible(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      user.displayName,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    Text(
                                      '${user.friendCode} · Nivel ${user.level}',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: context.color('muted'),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          switch (user.relation) {
                            'friend' => const Text('Amigo'),
                            'outgoing' => const Text('Enviada'),
                            'incoming' => FilledButton(
                              onPressed:
                                  model.socialBusy || user.friendshipId == null
                                  ? null
                                  : () => model.respondToFriendRequest(
                                      user.friendshipId!,
                                      'accept',
                                    ),
                              child: const Text('Aceptar'),
                            ),
                            _ => OutlinedButton(
                              onPressed: model.socialBusy
                                  ? null
                                  : () => model.sendFriendRequestByCodeOrId(
                                      targetId: user.id,
                                    ),
                              child: const Text('Conectar'),
                            ),
                          },
                        ],
                      ),
                    ),
                  ),
              ],
            ],
          ),
        ),
        if (overview.incomingRequests.isNotEmpty) ...[
          const SizedBox(height: 16),
          LiquidSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Eyebrow('Solicitudes recibidas'),
                const SizedBox(height: 10),
                for (final req in overview.incomingRequests)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            SocialAvatar(
                              name: req.user.displayName,
                              avatarUrl: req.user.avatarDataUrl,
                              size: 38,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                '${req.user.displayName} (${req.user.friendCode})',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            FilledButton(
                              onPressed: model.socialBusy
                                  ? null
                                  : () => model.respondToFriendRequest(
                                      req.id,
                                      'accept',
                                    ),
                              child: const Text('Aceptar'),
                            ),
                            OutlinedButton(
                              onPressed: model.socialBusy
                                  ? null
                                  : () => model.respondToFriendRequest(
                                      req.id,
                                      'decline',
                                    ),
                              child: const Text('Rechazar'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
        if (overview.outgoingRequests.isNotEmpty) ...[
          const SizedBox(height: 16),
          LiquidSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Eyebrow('Solicitudes enviadas'),
                const SizedBox(height: 8),
                for (final req in overview.outgoingRequests)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              req.user.displayName,
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              req.user.friendCode,
                              style: TextStyle(
                                fontSize: 12,
                                color: context.color('muted'),
                              ),
                            ),
                          ],
                        ),
                        TextButton(
                          onPressed: model.socialBusy
                              ? null
                              : () => model.respondToFriendRequest(
                                  req.id,
                                  'cancel',
                                ),
                          child: const Text('Cancelar'),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        LiquidSurface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Eyebrow('Tus amigos (${overview.friends.length})'),
              const SizedBox(height: 10),
              if (overview.friends.isEmpty)
                const Text(
                  'Todavía no tienes amigos aceptados. Comparte tu código QC o busca a alguien arriba.',
                  style: TextStyle(height: 1.6),
                )
              else
                for (final friend in overview.friends) ...[
                  Row(
                    children: [
                      SocialAvatar(
                        name: friend.displayName,
                        avatarUrl: friend.avatarDataUrl,
                        size: 42,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              friend.displayName,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${friend.friendCode} · Nivel ${friend.level} · Racha ${friend.bestStreak}d',
                              style: TextStyle(
                                fontSize: 12,
                                color: context.color('muted'),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () => showPrototypePage(
                          context,
                          FriendProfilePage(
                            userId: friend.id,
                            initialCard: friend,
                          ),
                        ),
                        child: const Text('Ver perfil'),
                      ),
                      OutlinedButton.icon(
                        onPressed: model.socialBusy
                            ? null
                            : () => _showNudgeDialog(
                                context,
                                model,
                                recipientId: friend.id,
                                recipientName: friend.displayName,
                              ),
                        icon: const Icon(Icons.bolt_rounded, size: 18),
                        label: const Text('Enviar ánimo'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                ],
            ],
          ),
        ),
      ],
    );
  }
}

class _ChallengesSection extends StatelessWidget {
  const _ChallengesSection({required this.overview, required this.model});
  final ApiSocialOverview overview;
  final PrototypeModel model;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      FilledButton.icon(
        onPressed: model.socialBusy
            ? null
            : () => showPrototypePage(
                context,
                ChallengeEditorPage(friends: overview.friends),
              ),
        icon: const Icon(Icons.flag_outlined),
        label: const Text('Crear reto con amigos'),
      ),
      const SizedBox(height: 16),
      if (overview.challenges.isEmpty)
        const LiquidSurface(
          child: Text(
            'Aún no participas en retos. Crea uno e invita a tus amigos para competir día a día.',
            style: TextStyle(height: 1.6),
          ),
        )
      else
        for (final challenge in overview.challenges) ...[
          LiquidSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      challenge.title,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    Chip(
                      label: Text(
                        challenge.status == 'completed'
                            ? 'Completado'
                            : 'Activo',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '${challenge.habitName} · ${amount(challenge.targetValue)} ${challenge.unit}/día · ${challenge.durationDays} días',
                  style: TextStyle(
                    fontSize: 13,
                    color: context.color('muted'),
                  ),
                ),
                if (challenge.description.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(challenge.description, style: const TextStyle(height: 1.5)),
                ],
                if (challenge.winnerName != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    '🏆 Ganador: ${challenge.winnerName}',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ],
                const SizedBox(height: 12),
                for (final p in challenge.participants)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: () => showPrototypePage(
                        context,
                        FriendProfilePage(userId: p.profileId),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${p.displayName} (${p.status == 'accepted' ? 'En curso' : p.status == 'invited' ? 'Invitado' : 'Declinó'})',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    fontSize: 13,
                                  ),
                                ),
                              ),
                              Text(
                                '${p.completedDays}/${challenge.durationDays} d · ${p.progressPct}%',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: context.color('muted'),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          LinearProgressIndicator(
                            value: (p.progressPct / 100).clamp(0.0, 1.0),
                            minHeight: 6,
                          ),
                        ],
                      ),
                    ),
                  ),
                const SizedBox(height: 6),
                if (challenge.myStatus == 'invited')
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      FilledButton(
                        onPressed: model.socialBusy
                            ? null
                            : () => model.respondToChallenge(
                                challenge.id,
                                'accept',
                              ),
                        child: const Text('Aceptar reto'),
                      ),
                      OutlinedButton(
                        onPressed: model.socialBusy
                            ? null
                            : () => model.respondToChallenge(
                                challenge.id,
                                'decline',
                              ),
                        child: const Text('Rechazar'),
                      ),
                    ],
                  )
                else if (challenge.myStatus == 'accepted' &&
                    challenge.status == 'active')
                  FilledButton.icon(
                    onPressed: model.socialBusy
                        ? null
                        : () => _showChallengeProgressDialog(
                            context,
                            model,
                            challenge,
                          ),
                    icon: const Icon(Icons.add_task_rounded),
                    label: const Text('Registrar avance hoy'),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],
    ],
  );
}

class _LeaderboardSection extends StatelessWidget {
  const _LeaderboardSection({required this.entries});
  final List<ApiSocialLeaderboardEntry> entries;

  @override
  Widget build(BuildContext context) => LiquidSurface(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Eyebrow('Clasificación de tu red'),
        const SizedBox(height: 12),
        if (entries.isEmpty)
          const Text('Sin participantes en el ranking todavía.')
        else
          for (final entry in entries)
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => showPrototypePage(
                  context,
                  FriendProfilePage(userId: entry.profileId),
                ),
                child: Row(
                  children: [
                    SizedBox(
                      width: 34,
                      child: Text(
                        '#${entry.rank}',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: entry.rank == 1
                              ? MobileTokens.laserBlue
                              : context.color('icon'),
                        ),
                      ),
                    ),
                    SocialAvatar(
                      name: entry.displayName,
                      avatarUrl: entry.avatarDataUrl,
                      size: 38,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            entry.isSelf
                                ? '${entry.displayName} (Tú)'
                                : entry.displayName,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text(
                            'Nivel ${entry.level} · Racha ${entry.bestStreak}d · ${entry.challengesCompleted} retos',
                            style: TextStyle(
                              fontSize: 12,
                              color: context.color('muted'),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      '${entry.score} pts',
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),
            ),
      ],
    ),
  );
}

class FriendProfilePage extends StatefulWidget {
  const FriendProfilePage({
    super.key,
    required this.userId,
    this.initialCard,
  });

  final String userId;
  final ApiSocialProfileCard? initialCard;

  @override
  State<FriendProfilePage> createState() => _FriendProfilePageState();
}

class _FriendProfilePageState extends State<FriendProfilePage> {
  ApiSocialProfileCard? _card;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _card = widget.initialCard;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loading) {
      _fetchProfile();
    }
  }

  Future<void> _fetchProfile() async {
    final model = PrototypeScope.of(context);
    final loaded = await model.loadUserProfile(widget.userId);
    if (!mounted) return;
    setState(() {
      if (loaded != null) _card = loaded;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.of(context);
    final card = _card;
    if (card == null) {
      return const DetailPage(
        title: 'Perfil social',
        children: [
          LiquidSurface(child: Text('Cargando perfil del amigo…')),
        ],
      );
    }
    final banner = socialBannerById(card.bannerPreset);
    return DetailPage(
      title: card.displayName,
      children: [
        if (_loading)
          const Padding(
            padding: EdgeInsets.only(bottom: 12),
            child: LinearProgressIndicator(),
          ),
        LiquidSurface(
          padding: EdgeInsets.zero,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: _socialBannerDecoration(
                  banner,
                  customBannerUrl: card.bannerCustomUrl,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        SocialAvatar(
                          name: card.displayName,
                          avatarUrl: card.avatarDataUrl,
                          size: 54,
                          accent: banner.accent,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                card.displayName,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 20,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              Text(
                                '${card.friendCode} · Nivel ${card.level} · ${card.xp} XP',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.85),
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      card.bio,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.92),
                        height: 1.45,
                      ),
                    ),
                    if (card.occupation.isNotEmpty ||
                        card.institution.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        [
                          if (card.occupation.isNotEmpty) card.occupation,
                          if (card.institution.isNotEmpty) card.institution,
                        ].join(' · '),
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.78),
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        LiquidPillBadge(
                          label: 'Racha ${card.bestStreak} d',
                          icon: Icons.local_fire_department_rounded,
                          tint: MobileTokens.amber,
                        ),
                        LiquidPillBadge(
                          label: '${card.achievementsCount} logros',
                          icon: Icons.emoji_events_outlined,
                          tint: MobileTokens.emerald,
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    if (card.showcaseBadges.isNotEmpty) ...[
                      const Eyebrow('Medallas destacadas'),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          for (final b in card.showcaseBadges)
                            LiquidPillBadge(
                              label: b.title,
                              icon: Icons.verified_rounded,
                              tint: banner.accent,
                            ),
                        ],
                      ),
                      const SizedBox(height: 14),
                    ],
                    if (card.unlockedBadges.isNotEmpty) ...[
                      Eyebrow(
                        'Colección de medallas (${card.unlockedBadges.length})',
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          for (final b in card.unlockedBadges)
                            LiquidPillBadge(
                              label: b.title,
                              icon: Icons.military_tech_rounded,
                            ),
                        ],
                      ),
                      const SizedBox(height: 14),
                    ],
                    const Eyebrow('Hábitos compartidos'),
                    const SizedBox(height: 8),
                    if (card.sharedHabits.isEmpty)
                      const Text(
                        'Este amigo mantiene sus hábitos en privado por defecto o aún no ha compartido ninguno.',
                        style: TextStyle(height: 1.5),
                      )
                    else
                      for (final h in card.sharedHabits)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      h.name,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                  Text(
                                    '${amount(h.valueToday)}/${amount(h.targetValue)} ${h.unit}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: context.color('muted'),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(6),
                                child: LinearProgressIndicator(
                                  value: h.targetValue <= 0
                                      ? 0
                                      : (h.valueToday / h.targetValue).clamp(
                                          0.0,
                                          1.0,
                                        ),
                                  minHeight: 5,
                                ),
                              ),
                            ],
                          ),
                        ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (card.recentPosts.isNotEmpty) ...[
          const SizedBox(height: 18),
          const Eyebrow('Publicaciones recientes'),
          const SizedBox(height: 10),
          for (final post in card.recentPosts) ...[
            _FeedPostCard(post: post, model: model),
            const SizedBox(height: 12),
          ],
        ],
        const SizedBox(height: 16),
        if (card.relation == 'self')
          FilledButton.icon(
            onPressed: () {
              Navigator.pop(context);
              showPrototypePage(
                context,
                SocialProfileEditorPage(profile: card),
              );
            },
            icon: const Icon(Icons.edit_outlined),
            label: const Text('Editar tarjeta'),
          )
        else if (card.relation == 'incoming' && card.friendshipId != null)
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              FilledButton(
                onPressed: model.socialBusy
                    ? null
                    : () async {
                        final ok = await model.respondToFriendRequest(
                          card.friendshipId!,
                          'accept',
                        );
                        if (ok && mounted) await _fetchProfile();
                      },
                child: const Text('Aceptar'),
              ),
              OutlinedButton(
                onPressed: model.socialBusy
                    ? null
                    : () async {
                        final ok = await model.respondToFriendRequest(
                          card.friendshipId!,
                          'decline',
                        );
                        if (ok && mounted) await _fetchProfile();
                      },
                child: const Text('Rechazar'),
              ),
            ],
          )
        else if (card.relation == 'outgoing')
          OutlinedButton(
            onPressed: model.socialBusy || card.friendshipId == null
                ? null
                : () async {
                    final ok = await model.respondToFriendRequest(
                      card.friendshipId!,
                      'cancel',
                    );
                    if (ok && mounted) await _fetchProfile();
                  },
            child: const Text('Cancelar solicitud'),
          )
        else if (card.relation == 'none')
          FilledButton.icon(
            onPressed: model.socialBusy
                ? null
                : () async {
                    final ok = await model.sendFriendRequestByCodeOrId(
                      targetId: card.id,
                    );
                    if (ok && mounted) await _fetchProfile();
                  },
            icon: const Icon(Icons.person_add_alt_1_rounded),
            label: const Text('Conectar'),
          )
        else ...[
          FilledButton.icon(
            onPressed: model.socialBusy
                ? null
                : () => _showNudgeDialog(
                    context,
                    model,
                    recipientId: card.id,
                    recipientName: card.displayName,
                  ),
            icon: const Icon(Icons.bolt_rounded),
            label: const Text('Enviar ánimo'),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: model.socialBusy
                ? null
                : () async {
                    final ok = await model.removeFriendById(card.id);
                    if (ok && context.mounted) {
                      Navigator.pop(context);
                    }
                  },
            icon: const Icon(Icons.person_remove_outlined),
            label: const Text('Eliminar de mis amigos'),
          ),
        ],
      ],
    );
  }
}

class SocialProfileEditorPage extends StatefulWidget {
  const SocialProfileEditorPage({super.key, required this.profile});
  final ApiSocialProfileCard profile;

  @override
  State<SocialProfileEditorPage> createState() =>
      _SocialProfileEditorPageState();
}

class _SocialProfileEditorPageState extends State<SocialProfileEditorPage> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.profile.displayName);
  late final _bio = TextEditingController(text: widget.profile.bio);
  late final _occupation = TextEditingController(
    text: widget.profile.occupation,
  );
  late final _institution = TextEditingController(
    text: widget.profile.institution,
  );
  late String _bannerPreset = widget.profile.bannerPreset;
  late final List<ApiSocialBadge> _selectedBadges = List.of(
    widget.profile.showcaseBadges,
  );

  @override
  void dispose() {
    _name.dispose();
    _bio.dispose();
    _occupation.dispose();
    _institution.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.of(context);
    return DetailPage(
      title: 'Personalizar tarjeta social',
      children: [
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _name,
                maxLength: 80,
                decoration: const InputDecoration(labelText: 'Nombre visible'),
                validator: (v) => (v?.trim().length ?? 0) < 2
                    ? 'Escribe al menos 2 caracteres.'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _bio,
                maxLength: 240,
                maxLines: 3,
                decoration: const InputDecoration(labelText: 'Biografía'),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _occupation,
                maxLength: 100,
                decoration: const InputDecoration(
                  labelText: 'Ocupación (opcional)',
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _institution,
                maxLength: 100,
                decoration: const InputDecoration(
                  labelText: 'Institución o equipo (opcional)',
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Tema del banner',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final preset in socialBannerPresets)
                    ChoiceChip(
                      avatar: CircleAvatar(backgroundColor: preset.accent),
                      label: Text(preset.label),
                      selected: _bannerPreset == preset.id,
                      onSelected: (_) =>
                          setState(() => _bannerPreset = preset.id),
                    ),
                ],
              ),
              const SizedBox(height: 18),
              const Text(
                'Medallas destacadas (máximo 4)',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final badge in availableSocialBadges)
                    FilterChip(
                      label: Text(badge.title),
                      selected: _selectedBadges.any((b) => b.id == badge.id),
                      onSelected: (selected) {
                        setState(() {
                          if (selected) {
                            if (_selectedBadges.length < 4 &&
                                !_selectedBadges.any((b) => b.id == badge.id)) {
                              _selectedBadges.add(badge);
                            }
                          } else {
                            _selectedBadges.removeWhere(
                              (b) => b.id == badge.id,
                            );
                          }
                        });
                      },
                    ),
                ],
              ),
              const SizedBox(height: 22),
              FilledButton(
                onPressed: model.socialBusy
                    ? null
                    : () async {
                        if (!_form.currentState!.validate()) return;
                        final ok = await model.updateMySocialProfile(
                          displayName: _name.text.trim(),
                          bio: _bio.text.trim(),
                          occupation: _occupation.text.trim(),
                          institution: _institution.text.trim(),
                          bannerPreset: _bannerPreset,
                          showcaseBadges: _selectedBadges,
                        );
                        if (!context.mounted) return;
                        if (ok) {
                          Navigator.pop(context);
                        } else if (model.socialError != null) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(model.socialError!)),
                          );
                        }
                      },
                child: const Text('Guardar tarjeta social'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class ChallengeEditorPage extends StatefulWidget {
  const ChallengeEditorPage({super.key, required this.friends});
  final List<ApiSocialProfileCard> friends;

  @override
  State<ChallengeEditorPage> createState() => _ChallengeEditorPageState();
}

class _ChallengeEditorPageState extends State<ChallengeEditorPage> {
  final _form = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _habitName = TextEditingController();
  final _target = TextEditingController(text: '20');
  final _unit = TextEditingController(text: 'min');
  final _days = TextEditingController(text: '7');
  final Set<String> _invitees = <String>{};

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _habitName.dispose();
    _target.dispose();
    _unit.dispose();
    _days.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.of(context);
    return DetailPage(
      title: 'Nuevo reto con amigos',
      children: [
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _title,
                maxLength: 80,
                decoration: const InputDecoration(labelText: 'Título del reto'),
                validator: (v) => (v?.trim().length ?? 0) < 3
                    ? 'Escribe al menos 3 caracteres.'
                    : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _description,
                maxLength: 240,
                decoration: const InputDecoration(
                  labelText: 'Descripción (opcional)',
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _habitName,
                maxLength: 60,
                decoration: const InputDecoration(
                  labelText: 'Hábito del reto',
                ),
                validator: (v) => (v?.trim().length ?? 0) < 2
                    ? 'Escribe el nombre del hábito.'
                    : null,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _target,
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      decoration: const InputDecoration(
                        labelText: 'Meta diaria',
                      ),
                      validator: (v) {
                        final parsed = double.tryParse(
                          (v ?? '').replaceAll(',', '.'),
                        );
                        return parsed == null || parsed <= 0
                            ? 'Mayor que 0'
                            : null;
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _unit,
                      maxLength: 40,
                      decoration: const InputDecoration(
                        labelText: 'Unidad',
                        counterText: '',
                      ),
                      validator: (v) =>
                          (v?.trim().isEmpty ?? true) ? 'Obligatoria' : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _days,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Duración en días (1 a 90)',
                ),
                validator: (v) {
                  final parsed = int.tryParse((v ?? '').trim());
                  return parsed == null || parsed < 1 || parsed > 90
                      ? 'Entre 1 y 90 días.'
                      : null;
                },
              ),
              if (widget.friends.isNotEmpty) ...[
                const SizedBox(height: 16),
                const Text(
                  'Invitar amigos',
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final friend in widget.friends)
                      FilterChip(
                        label: Text(friend.displayName),
                        selected: _invitees.contains(friend.id),
                        onSelected: (selected) => setState(() {
                          if (selected) {
                            _invitees.add(friend.id);
                          } else {
                            _invitees.remove(friend.id);
                          }
                        }),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 22),
              FilledButton(
                onPressed: model.socialBusy
                    ? null
                    : () async {
                        if (!_form.currentState!.validate()) return;
                        final ok = await model.createChallenge(
                          title: _title.text,
                          description: _description.text,
                          habitName: _habitName.text,
                          targetValue: double.parse(
                            _target.text.replaceAll(',', '.'),
                          ),
                          unit: _unit.text,
                          durationDays: int.parse(_days.text.trim()),
                          inviteeIds: _invitees.toList(growable: false),
                        );
                        if (!context.mounted) return;
                        if (ok) {
                          Navigator.pop(context);
                        } else if (model.socialError != null) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(model.socialError!)),
                          );
                        }
                      },
                child: const Text('Lanzar reto'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

Future<void> _showChallengeProgressDialog(
  BuildContext context,
  PrototypeModel model,
  ApiSocialChallenge challenge,
) async {
  final controller = TextEditingController(text: amount(challenge.targetValue));
  final value = await showDialog<double>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text('Avance · ${challenge.title}'),
      content: TextField(
        controller: controller,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        decoration: InputDecoration(
          labelText: 'Cantidad (${challenge.unit})',
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: () {
            final parsed = double.tryParse(
              controller.text.replaceAll(',', '.').trim(),
            );
            if (parsed != null && parsed >= 0) {
              Navigator.pop(dialogContext, parsed);
            }
          },
          child: const Text('Guardar'),
        ),
      ],
    ),
  );
  controller.dispose();
  if (value != null && context.mounted) {
    final ok = await model.logChallengeProgress(challenge.id, value);
    if (!ok && context.mounted && model.socialError != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(model.socialError!)),
      );
    }
  }
}

Future<void> _showNudgeDialog(
  BuildContext context,
  PrototypeModel model, {
  required String recipientId,
  required String recipientName,
  String? challengeId,
}) async {
  final controller = TextEditingController(
    text: '¡Vamos con todo hoy en tu rutina!',
  );
  final message = await showDialog<String>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text('Enviar ánimo a $recipientName'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final preset in const [
                '¡Vamos con todo hoy en tu rutina!',
                '¡Excelente racha, sigue así!',
                '¡Un paso más hoy!',
              ])
                ActionChip(
                  label: Text(preset),
                  onPressed: () => controller.text = preset,
                ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: controller,
            maxLength: 200,
            decoration: const InputDecoration(labelText: 'Mensaje'),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dialogContext),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(dialogContext, controller.text.trim()),
          child: const Text('Enviar'),
        ),
      ],
    ),
  );
  controller.dispose();
  if (message != null && context.mounted) {
    final ok = await model.sendNudgeToFriend(
      recipientId: recipientId,
      challengeId: challengeId,
      message: message,
    );
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ok
                ? 'Ánimo enviado a $recipientName.'
                : (model.socialError ?? 'No se pudo enviar el ánimo.'),
          ),
        ),
      );
    }
  }
}
