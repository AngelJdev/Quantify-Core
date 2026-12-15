import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'generated_tokens.dart';
import 'state.dart';

class PrototypeAppearance extends InheritedWidget {
  const PrototypeAppearance({
    super.key,
    required this.settings,
    required this.onChanged,
    required super.child,
  });
  final VisualSettings settings;
  final ValueChanged<VisualSettings> onChanged;
  static PrototypeAppearance of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PrototypeAppearance>()!;
  @override
  bool updateShouldNotify(PrototypeAppearance oldWidget) =>
      settings != oldWidget.settings;
}

extension PrototypeDesign on BuildContext {
  Map<String, Color> get palette => Theme.of(this).brightness == Brightness.dark
      ? MobileTokens.dark
      : MobileTokens.light;
  Color color(String role) => palette[role]!;
  bool get reducedMotion =>
      MediaQuery.disableAnimationsOf(this) ||
      MediaQuery.accessibleNavigationOf(this) ||
      PrototypeAppearance.of(this).settings.reducedMotion;
  bool get glassEnabled =>
      PrototypeAppearance.of(this).settings.glass &&
      !MediaQuery.highContrastOf(this);
  Duration motion(Duration duration) =>
      reducedMotion ? Duration.zero : duration;
}

ThemeData prototypeTheme(Brightness brightness) {
  final colors = brightness == Brightness.dark
      ? MobileTokens.dark
      : MobileTokens.light;
  final scheme =
      ColorScheme.fromSeed(
        seedColor: MobileTokens.laserBlue,
        brightness: brightness,
      ).copyWith(
        primary: colors['action'],
        onPrimary: colors['onAction'],
        surface: colors['surface'],
        onSurface: colors['text'],
        secondary: colors['icon'],
        onSurfaceVariant: colors['muted'],
        outline: colors['controlBorder'],
        error: MobileTokens.crimson,
      );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: 'Inter',
    scaffoldBackgroundColor: colors['canvas'],
    textTheme: Typography.material2021(platform: TargetPlatform.android).black
        .apply(
          fontFamily: 'Inter',
          bodyColor: colors['text'],
          displayColor: colors['text'],
        ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 52),
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14),
        textStyle: const TextStyle(
          fontFamily: 'Inter',
          fontWeight: FontWeight.w600,
        ),
        shape: const StadiumBorder(),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        foregroundColor: colors['text'],
        side: BorderSide(color: colors['controlBorder']!),
        shape: const StadiumBorder(),
      ),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: IconButton.styleFrom(minimumSize: const Size(48, 48)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: colors['surface'],
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(18)),
      contentPadding: const EdgeInsets.all(16),
    ),
    dividerColor: colors['line'],
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: colors['surface'],
      modalBackgroundColor: colors['surface'],
    ),
    splashFactory: NoSplash.splashFactory,
  );
}

class QMark extends StatelessWidget {
  const QMark({super.key, this.size = 30});
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(
    size: Size.square(size),
    painter: _QPainter(context.color('icon')),
  );
}

class _QPainter extends CustomPainter {
  const _QPainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    // Canonical modelo.json symbol; generation asserts this geometry is current.
    canvas.scale(size.width / 100, size.height / 100);
    final pen = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 12
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(const Offset(50, 46), 34, pen);
    canvas.drawLine(const Offset(62, 66), const Offset(86, 88), pen);
  }

  @override
  bool shouldRepaint(_QPainter oldDelegate) => color != oldDelegate.color;
}

class _LiquidGlassRimPainter extends CustomPainter {
  const _LiquidGlassRimPainter({
    required this.borderRadius,
    required this.dark,
    required this.intensity,
    required this.tint,
  });

  final BorderRadius borderRadius;
  final bool dark;
  final double intensity;
  final Color tint;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final rect = Offset.zero & size;
    final rrect = borderRadius.toRRect(rect).deflate(0.55);
    final topAlpha = ((dark ? 0.44 : 0.92) * (0.45 + 0.55 * intensity)).clamp(0.0, 1.0);
    final midAlpha = ((dark ? 0.16 : 0.34) * (0.4 + 0.6 * intensity)).clamp(0.0, 1.0);
    final bottomAlpha = ((dark ? 0.22 : 0.48) * (0.45 + 0.55 * intensity)).clamp(0.0, 1.0);

    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.15
      ..shader = LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [
          MobileTokens.white.withValues(alpha: topAlpha),
          tint.withValues(alpha: midAlpha),
          MobileTokens.cyan.withValues(alpha: midAlpha * 0.8),
          MobileTokens.white.withValues(alpha: bottomAlpha),
        ],
        stops: const [0.0, 0.34, 0.7, 1.0],
      ).createShader(rect);

    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(_LiquidGlassRimPainter oldDelegate) =>
      borderRadius != oldDelegate.borderRadius ||
      dark != oldDelegate.dark ||
      intensity != oldDelegate.intensity ||
      tint != oldDelegate.tint;
}

class _LiquidPressWrapper extends StatefulWidget {
  const _LiquidPressWrapper({required this.child, required this.enabled});
  final Widget child;
  final bool enabled;

  @override
  State<_LiquidPressWrapper> createState() => _LiquidPressWrapperState();
}

class _LiquidPressWrapperState extends State<_LiquidPressWrapper>
    with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 110),
    reverseDuration: const Duration(milliseconds: 220),
    animationBehavior: AnimationBehavior.preserve,
  );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _down(PointerDownEvent _) {
    if (!widget.enabled || context.reducedMotion) return;
    _controller.forward();
  }

  void _up(PointerEvent _) {
    if (_controller.value > 0 || _controller.isAnimating) {
      _controller.reverse();
    }
  }

  @override
  Widget build(BuildContext context) => Listener(
    behavior: HitTestBehavior.translucent,
    onPointerDown: _down,
    onPointerUp: _up,
    onPointerCancel: _up,
    child: AnimatedBuilder(
      animation: _controller,
      child: widget.child,
      builder: (context, child) {
        final t = Curves.easeOutCubic.transform(_controller.value);
        return Transform.scale(scale: 1.0 - 0.024 * t, child: child);
      },
    ),
  );
}

class LiquidSurface extends StatelessWidget {
  const LiquidSurface({
    super.key,
    required this.child,
    this.blur = false,
    this.padding = const EdgeInsets.all(20),
    this.radius = MobileTokens.surfaceRadius,
    this.customRadius,
    this.tint,
    this.onTap,
    this.interactive = false,
  });
  final Widget child;
  final bool blur;
  final EdgeInsetsGeometry padding;
  final double radius;
  final BorderRadius? customRadius;
  final Color? tint;
  final VoidCallback? onTap;
  final bool interactive;

  @override
  Widget build(BuildContext context) {
    final settings = PrototypeAppearance.of(context).settings;
    final glass = context.glassEnabled;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final surface = context.color('surface');
    final intensity = settings.intensity.clamp(0.0, 1.0);
    final effectiveRadius = customRadius ?? BorderRadius.circular(radius);
    final refractionTint = tint ?? MobileTokens.skyLaser;
    final opacity =
        (dark ? MobileTokens.darkOpacity : MobileTokens.lightOpacity) +
        (1 - intensity) * .18;

    Widget bodyContent = Padding(padding: padding, child: child);
    if (onTap != null) {
      bodyContent = InkWell(
        borderRadius: effectiveRadius,
        onTap: () {
          HapticFeedback.lightImpact();
          onTap!();
        },
        child: bodyContent,
      );
    }

    Widget surfaceBox = DecoratedBox(
      decoration: BoxDecoration(
        color: glass ? null : surface,
        borderRadius: effectiveRadius,
        border: glass ? null : Border.all(color: context.color('line')),
        boxShadow: glass
            ? [
                BoxShadow(
                  color: MobileTokens.deepCobalt.withValues(
                    alpha: (dark ? 0.34 : 0.12) * (0.65 + 0.35 * intensity),
                  ),
                  blurRadius: 28,
                  offset: const Offset(0, 12),
                  spreadRadius: -7,
                ),
                BoxShadow(
                  color: refractionTint.withValues(
                    alpha: (dark ? 0.14 : 0.08) * intensity,
                  ),
                  blurRadius: 14,
                  offset: const Offset(0, 4),
                  spreadRadius: -4,
                ),
              ]
            : null,
        gradient: glass
            ? LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color.lerp(
                    surface,
                    MobileTokens.white,
                    dark ? .11 : .28,
                  )!.withValues(alpha: (opacity + .12).clamp(0.0, 1.0)),
                  surface.withValues(alpha: opacity.clamp(0.0, 1.0)),
                  Color.lerp(
                    surface,
                    refractionTint,
                    dark ? .14 : .09,
                  )!.withValues(alpha: (opacity + .07).clamp(0.0, 1.0)),
                ],
                stops: const [0.0, 0.46, 1.0],
              )
            : null,
      ),
      child: Material(
        type: MaterialType.transparency,
        child: ClipRRect(
          borderRadius: effectiveRadius,
          child: CustomPaint(
            foregroundPainter: glass
                ? _LiquidGlassRimPainter(
                    borderRadius: effectiveRadius,
                    dark: dark,
                    intensity: intensity,
                    tint: refractionTint,
                  )
                : null,
            child: Stack(
              children: [
                if (glass) ...[
                  Positioned(
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 22,
                    child: IgnorePointer(
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              MobileTokens.white.withValues(
                                alpha:
                                    (dark ? 0.11 : 0.38) *
                                    MobileTokens.highlightAlpha *
                                    intensity,
                              ),
                              MobileTokens.white.withValues(alpha: 0),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  Positioned(
                    top: 0,
                    left: radius * 0.45,
                    right: radius * 0.45,
                    child: IgnorePointer(
                      child: Container(
                        height: 1.2,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              MobileTokens.white.withValues(alpha: 0),
                              MobileTokens.white.withValues(
                                alpha:
                                    (dark ? 0.48 : 0.92) *
                                    MobileTokens.highlightAlpha *
                                    intensity,
                              ),
                              MobileTokens.white.withValues(alpha: 0),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
                bodyContent,
              ],
            ),
          ),
        ),
      ),
    );

    if (interactive || onTap != null) {
      surfaceBox = _LiquidPressWrapper(
        enabled: true,
        child: surfaceBox,
      );
    }

    if (!glass || !blur || settings.economy) return surfaceBox;
    final sigma =
        MobileTokens.minimumSigma +
        (MobileTokens.maximumSigma - MobileTokens.minimumSigma) *
            settings.intensity;
    // Exactly two non-overlapping filters in the shell. List cards never blur.
    return ClipRRect(
      borderRadius: effectiveRadius,
      child: BackdropFilter.grouped(
        filter: ui.ImageFilter.blur(sigmaX: sigma, sigmaY: sigma),
        child: surfaceBox,
      ),
    );
  }
}

class LiquidHeroCard extends StatelessWidget {
  const LiquidHeroCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(24),
    this.radius = MobileTokens.surfaceRadius,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final settings = PrototypeAppearance.of(context).settings;
    final glass = context.glassEnabled;
    final intensity = settings.intensity.clamp(0.0, 1.0);
    final effectiveRadius = BorderRadius.circular(radius);

    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: effectiveRadius,
        color: glass ? null : MobileTokens.laserBlue,
        gradient: glass
            ? const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  MobileTokens.skyLaser,
                  MobileTokens.laserBlue,
                  MobileTokens.deepCobalt,
                ],
                stops: [0.0, 0.52, 1.0],
              )
            : null,
        boxShadow: glass
            ? [
                BoxShadow(
                  color: MobileTokens.laserBlue.withValues(
                    alpha: 0.34 * (0.6 + 0.4 * intensity),
                  ),
                  blurRadius: 28,
                  offset: const Offset(0, 14),
                  spreadRadius: -8,
                ),
              ]
            : null,
      ),
      child: ClipRRect(
        borderRadius: effectiveRadius,
        child: CustomPaint(
          foregroundPainter: glass
              ? _LiquidGlassRimPainter(
                  borderRadius: effectiveRadius,
                  dark: true,
                  intensity: intensity,
                  tint: MobileTokens.cyan,
                )
              : null,
          child: Stack(
            children: [
              if (glass)
                Positioned.fill(
                  child: IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: RadialGradient(
                          center: const Alignment(-0.75, -0.85),
                          radius: 1.15,
                          colors: [
                            MobileTokens.white.withValues(alpha: 0.24 * intensity),
                            MobileTokens.cyan.withValues(alpha: 0.12 * intensity),
                            Colors.transparent,
                          ],
                          stops: const [0.0, 0.38, 1.0],
                        ),
                      ),
                    ),
                  ),
                ),
              Padding(padding: padding, child: child),
            ],
          ),
        ),
      ),
    );
  }
}

class LiquidPillBadge extends StatelessWidget {
  const LiquidPillBadge({
    super.key,
    required this.label,
    this.icon,
    this.tint,
    this.onTap,
  });

  final String label;
  final IconData? icon;
  final Color? tint;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final glass = context.glassEnabled;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final accent = tint ?? context.color('icon');
    final pill = Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        gradient: glass
            ? LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  accent.withValues(alpha: dark ? 0.22 : 0.14),
                  accent.withValues(alpha: dark ? 0.10 : 0.06),
                ],
              )
            : null,
        color: glass ? null : accent.withValues(alpha: 0.12),
        border: Border.all(
          color: glass
              ? MobileTokens.white.withValues(alpha: dark ? 0.22 : 0.65)
              : accent.withValues(alpha: 0.28),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: accent),
            const SizedBox(width: 5),
          ],
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
    if (onTap == null) return pill;
    return GestureDetector(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap!();
      },
      child: pill,
    );
  }
}

class LiquidSegmentedControl<T> extends StatelessWidget {
  const LiquidSegmentedControl({
    super.key,
    required this.segments,
    required this.selected,
    required this.onChanged,
  });

  final List<({T value, String label, IconData? icon})> segments;
  final T selected;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final textSize = MediaQuery.textScalerOf(context).scale(14);
    final glass = context.glassEnabled;
    final dark = Theme.of(context).brightness == Brightness.dark;

    if (width < 350 || textSize > 18.5 || segments.length > 4) {
      return Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final seg in segments)
            ChoiceChip(
              avatar: seg.icon == null ? null : Icon(seg.icon, size: 16),
              label: Text(seg.label),
              selected: seg.value == selected,
              onSelected: (_) {
                HapticFeedback.selectionClick();
                onChanged(seg.value);
              },
            ),
        ],
      );
    }

    final selectedIndex = segments
        .indexWhere((s) => s.value == selected)
        .clamp(0, segments.length - 1);

    return LiquidSurface(
      radius: 24,
      padding: const EdgeInsets.all(4),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final itemWidth = constraints.maxWidth / segments.length;
          return SizedBox(
            height: 44,
            child: Stack(
              children: [
                AnimatedPositioned(
                  duration: context.motion(MobileTokens.navigationMs),
                  curve: Curves.easeOutCubic,
                  left: itemWidth * selectedIndex,
                  top: 0,
                  bottom: 0,
                  width: itemWidth,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(20),
                      gradient: glass
                          ? const LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [
                                MobileTokens.skyLaser,
                                MobileTokens.laserBlue,
                              ],
                            )
                          : null,
                      color: glass ? null : MobileTokens.laserBlue,
                      border: glass
                          ? Border.all(
                              color: MobileTokens.white.withValues(
                                alpha: dark ? 0.36 : 0.6,
                              ),
                            )
                          : null,
                      boxShadow: glass
                          ? [
                              BoxShadow(
                                color: MobileTokens.laserBlue.withValues(
                                  alpha: 0.28,
                                ),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ]
                          : null,
                    ),
                  ),
                ),
                Row(
                  children: [
                    for (final seg in segments)
                      Expanded(
                        child: Semantics(
                          button: true,
                          selected: seg.value == selected,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(20),
                            onTap: () {
                              if (seg.value != selected) {
                                HapticFeedback.selectionClick();
                                onChanged(seg.value);
                              }
                            },
                            child: Center(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                ),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      if (seg.icon != null) ...[
                                        Icon(
                                          seg.icon,
                                          size: 15,
                                          color: seg.value == selected
                                              ? MobileTokens.white
                                              : context.color('muted'),
                                        ),
                                        const SizedBox(width: 5),
                                      ],
                                      Text(
                                        seg.label,
                                        maxLines: 1,
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: seg.value == selected
                                              ? FontWeight.w700
                                              : FontWeight.w600,
                                          color: seg.value == selected
                                              ? MobileTokens.white
                                              : context.color('text'),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class PrototypeBackdrop extends StatelessWidget {
  const PrototypeBackdrop({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) {
    final intensity = PrototypeAppearance.of(context).settings.intensity;
    final alpha = MobileTokens.backdropAlpha * (.5 + intensity);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: context.color('canvas'),
        gradient: context.glassEnabled
            ? RadialGradient(
                center: const Alignment(.9, -.7),
                radius: 1.1,
                colors: [
                  Color.alphaBlend(
                    MobileTokens.skyLaser.withValues(alpha: alpha),
                    context.color('canvas'),
                  ),
                  context.color('canvas'),
                ],
              )
            : null,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: context.glassEnabled
              ? RadialGradient(
                  center: const Alignment(-1, .25),
                  radius: .85,
                  colors: [
                    MobileTokens.cyan.withValues(alpha: alpha * .55),
                    MobileTokens.cyan.withValues(alpha: 0),
                  ],
                )
              : null,
        ),
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: context.glassEnabled
                ? RadialGradient(
                    center: const Alignment(.9, 1.1),
                    radius: .9,
                    colors: [
                      MobileTokens.laserBlue.withValues(alpha: alpha * .8),
                      MobileTokens.laserBlue.withValues(alpha: 0),
                    ],
                  )
                : null,
          ),
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: context.glassEnabled
                  ? RadialGradient(
                      center: const Alignment(-.85, -.85),
                      radius: .85,
                      colors: [
                        MobileTokens.skyLaser.withValues(alpha: alpha * .42),
                        MobileTokens.skyLaser.withValues(alpha: 0),
                      ],
                    )
                  : null,
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

class Eyebrow extends StatelessWidget {
  const Eyebrow(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Text(
    text.toUpperCase(),
    style: TextStyle(
      fontSize: 10,
      fontWeight: FontWeight.w700,
      letterSpacing: 1.7,
      color: context.color('muted'),
    ),
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key, this.subtitle, this.trailing});
  final String title;
  final String? subtitle;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: const TextStyle(
                fontSize: 26,
                height: 1.18,
                letterSpacing: -1.1,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (subtitle != null)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  subtitle!,
                  style: TextStyle(color: context.color('muted'), height: 1.6),
                ),
              ),
          ],
        ),
      ),
      if (trailing != null) ...[const SizedBox(width: 12), trailing!],
    ],
  );
}

class DemoNote extends StatelessWidget {
  const DemoNote({super.key});
  @override
  Widget build(BuildContext context) {
    final model = PrototypeScope.maybeOf(context);
    final String text;
    if (model != null && model.isConnected) {
      text = 'Conectado a Quantify API · Datos sincronizados con PostgreSQL.';
    } else if (model != null && model.apiConfigured) {
      text =
          'Conectado a Quantify API · Inicia sesión con Keycloak para usar PostgreSQL.';
    } else {
      text = 'Vista previa · Datos de ejemplo, solo durante esta visita.';
    }
    return Text(
      text,
      style: TextStyle(fontSize: 11, color: context.color('muted'), height: 1.5),
    );
  }
}

class DetailPage extends StatelessWidget {
  const DetailPage({super.key, required this.title, required this.children});
  final String title;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Scaffold(
    body: PrototypeBackdrop(
      child: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(MobileTokens.margin),
          children: [
            Row(
              children: [
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  tooltip: 'Volver',
                  icon: const Icon(Icons.arrow_back_rounded),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),
            ...children,
          ],
        ),
      ),
    ),
  );
}

void showPrototypePage(BuildContext context, Widget page) {
  Navigator.of(context).push(
    PageRouteBuilder<void>(
      pageBuilder: (context, animation, secondaryAnimation) => page,
      transitionDuration: context.motion(MobileTokens.pageMs),
      reverseTransitionDuration: context.motion(MobileTokens.responseMs),
      transitionsBuilder: (context, animation, secondaryAnimation, child) {
        final curve = animation.drive(CurveTween(curve: Curves.easeOutQuart));
        return FadeTransition(
          opacity: curve,
          child: SlideTransition(
            position: Tween(
              begin: const Offset(0, .028),
              end: Offset.zero,
            ).animate(curve),
            child: ScaleTransition(
              scale: Tween(begin: 0.985, end: 1.0).animate(curve),
              child: child,
            ),
          ),
        );
      },
    ),
  );
}

String amount(double value) {
  if (value == value.roundToDouble()) return value.toInt().toString();
  return value
      .toStringAsFixed(3)
      .replaceFirst(RegExp(r'0+$'), '')
      .replaceFirst(RegExp(r'\.$'), '');
}
