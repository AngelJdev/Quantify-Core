import 'package:flutter/material.dart';

import '../api/mobile_api.dart';
import 'generated_tokens.dart';

@immutable
class VisualSettings {
  const VisualSettings({
    this.glass = true,
    this.intensity = MobileTokens.defaultIntensity,
    this.reducedMotion = false,
    this.economy = false,
    this.theme = ThemeMode.system,
  });
  final bool glass, reducedMotion, economy;
  final double intensity;
  final ThemeMode theme;
  VisualSettings copyWith({
    bool? glass,
    double? intensity,
    bool? reducedMotion,
    bool? economy,
    ThemeMode? theme,
  }) => VisualSettings(
    glass: glass ?? this.glass,
    intensity: intensity ?? this.intensity,
    reducedMotion: reducedMotion ?? this.reducedMotion,
    economy: economy ?? this.economy,
    theme: theme ?? this.theme,
  );
}

@immutable
class PrototypeHabit {
  const PrototypeHabit({
    required this.id,
    required this.name,
    required this.target,
    required this.unit,
    required this.icon,
    this.value = 0,
    this.paused = false,
    this.archived = false,
    this.days = const [1, 2, 3, 4, 5],
    this.timeZone = 'America/Mexico_City',
    this.effectiveFrom = '2026-11-20',
    this.version = 1,
  });
  final String id, name, unit, timeZone, effectiveFrom;
  final double target, value;
  final IconData icon;
  final bool paused, archived;
  final List<int> days;
  final int version;
  double get progress => target <= 0 ? 0 : (value / target).clamp(0, 1);
  PrototypeHabit copyWith({
    String? name,
    double? target,
    String? unit,
    double? value,
    bool? paused,
    bool? archived,
    List<int>? days,
    String? timeZone,
    String? effectiveFrom,
    int? version,
  }) => PrototypeHabit(
    id: id,
    name: name ?? this.name,
    target: target ?? this.target,
    unit: unit ?? this.unit,
    icon: icon,
    value: value ?? this.value,
    paused: paused ?? this.paused,
    archived: archived ?? this.archived,
    days: days ?? this.days,
    timeZone: timeZone ?? this.timeZone,
    effectiveFrom: effectiveFrom ?? this.effectiveFrom,
    version: version ?? this.version,
  );
}

@immutable
class PrototypeEntry {
  const PrototypeEntry({
    required this.habitId,
    required this.name,
    required this.value,
    required this.unit,
    this.date = '2026-11-20',
  });
  final String habitId, name, unit, date;
  final double value;
}

enum AssistantDraftState { pending, saved, discarded }

@immutable
class AssistantMessageItem {
  const AssistantMessageItem({
    required this.id,
    required this.role,
    required this.text,
    this.draft,
    this.missingFields = const [],
    this.outOfScope = false,
    this.model,
    this.contextUsed = false,
    this.draftIdempotencyKey,
    this.draftState = AssistantDraftState.pending,
  });

  final String id;
  final String role;
  final String text;
  final ApiHabitDraft? draft;
  final List<String> missingFields;
  final bool outOfScope;
  final String? model;
  final bool contextUsed;
  final String? draftIdempotencyKey;
  final AssistantDraftState draftState;

  AssistantMessageItem copyWith({AssistantDraftState? draftState}) =>
      AssistantMessageItem(
        id: id,
        role: role,
        text: text,
        draft: draft,
        missingFields: missingFields,
        outOfScope: outOfScope,
        model: model,
        contextUsed: contextUsed,
        draftIdempotencyKey: draftIdempotencyKey,
        draftState: draftState ?? this.draftState,
      );
}

IconData _iconForHabit(String name, String unit) {
  final lower = '${name.toLowerCase()} ${unit.toLowerCase()}';
  if (lower.contains('agua') || lower.contains('vaso') || lower.contains('ml')) {
    return Icons.water_drop_outlined;
  }
  if (lower.contains('camin') || lower.contains('corr') || lower.contains('paso')) {
    return Icons.directions_walk_rounded;
  }
  if (lower.contains('lect') || lower.contains('leer') || lower.contains('pág')) {
    return Icons.menu_book_rounded;
  }
  return Icons.checklist_rounded;
}

class PrototypeModel extends ChangeNotifier {
  PrototypeModel({this.apiConfigured = false})
    : _api = null,
      _clock = null,
      _habits = <PrototypeHabit>[
        const PrototypeHabit(
          id: 'reading',
          name: 'Lectura',
          target: 20,
          unit: 'min',
          value: 20,
          icon: Icons.menu_book_rounded,
        ),
        const PrototypeHabit(
          id: 'walking',
          name: 'Caminar',
          target: 20,
          unit: 'min',
          value: 12,
          icon: Icons.directions_walk_rounded,
        ),
        const PrototypeHabit(
          id: 'water',
          name: 'Tomar agua',
          target: 8,
          unit: 'vasos',
          value: 5,
          icon: Icons.water_drop_outlined,
        ),
      ];

  PrototypeModel.connected({
    required this._api,
    this._clock,
  }) : apiConfigured = true,
       _habits = <PrototypeHabit>[];

  final bool apiConfigured;
  final MobileApiClient? _api;
  final DateTime Function()? _clock;
  final List<PrototypeHabit> _habits;
  final _entries = <String, PrototypeEntry>{};
  final _connectedEntries = <PrototypeEntry>[];
  final _apiHabits = <String, ApiHabit>{};
  final _todayCheckIns = <String, ApiCheckIn>{};
  final _checkInsByHabitAndDate = <String, Map<String, ApiCheckIn>>{};
  final _habitMetrics = <String, ApiHabitMetrics>{};
  int _sequence = 0;
  bool _disposed = false;

  bool loading = false;
  bool saving = false;
  String? errorMessage;
  ApiProfile? profile;
  String preferredTimeZone = 'America/Mexico_City';
  String? _overrideNewHabitTimeZone;
  ApiDashboardProgress? dashboardProgress;
  List<ApiTrendPoint> weeklyTrends = const [];
  List<ApiTrendPoint> monthlyTrends = const [];
  ApiAssistantConsent? assistantConsent;
  bool assistantConsentSaving = false;
  bool assistantSending = false;
  String? assistantError;
  bool includeHabitContext = true;
  final _assistantMessages = <AssistantMessageItem>[];

  ApiSocialOverview? socialOverview;
  bool socialLoading = false;
  bool socialBusy = false;
  String? socialError;
  List<ApiSocialProfileCard> socialSearchResults = const [];
  bool socialSearching = false;
  String? _syncedIdentityKey;
  final Set<String> _dismissedNudgeIds = <String>{};

  List<AssistantMessageItem> get assistantMessages =>
      List.unmodifiable(_assistantMessages);

  bool get isConnected => _api != null;
  bool get isConnectedOrConfigured => isConnected || apiConfigured;
  String? get connectedProviderLabel {
    final provider = _api?.session.userIdentity?.provider;
    switch (provider) {
      case 'google':
        return 'Google';
      case 'facebook':
        return 'Facebook';
      case 'keycloak':
        return 'Keycloak';
      default:
        return isConnected ? 'Keycloak' : null;
    }
  }

  int get socialPendingCount {
    final overview = socialOverview;
    if (!isConnected || overview == null) return 0;
    final invites = overview.challenges
        .where((c) => c.status == 'active' && c.myStatus == 'invited')
        .length;
    return overview.incomingRequests.length + invites;
  }

  List<ApiSocialNudge> get incomingNudges {
    final overview = socialOverview;
    if (!isConnected || overview == null) return const [];
    return overview.nudges
        .where((n) => n.recipientId == overview.profile.id)
        .toList(growable: false);
  }

  ApiSocialNudge? get activeNudgeAlert {
    for (final nudge in incomingNudges) {
      if (!_dismissedNudgeIds.contains(nudge.id)) return nudge;
    }
    return null;
  }

  int get unreadNudgesCount => incomingNudges
      .where((n) => !_dismissedNudgeIds.contains(n.id))
      .length;

  void dismissNudge(String id) {
    _dismissedNudgeIds.add(id);
    _safeNotify();
  }

  List<ApiSocialBadge> computedUnlockedBadges({
    required int bestStreak,
    required int completedCount,
    ApiSocialOverview? overview,
  }) {
    final badges = <ApiSocialBadge>[];
    if (_habits.isNotEmpty) {
      badges.add(
        const ApiSocialBadge(
          id: 'first-habit',
          title: 'Primer hábito',
          icon: 'habitos',
        ),
      );
    }
    if (completedCount > 0) {
      badges.add(
        const ApiSocialBadge(
          id: 'early-bird',
          title: 'Madrugador',
          icon: 'fuego',
        ),
      );
    }
    if (bestStreak >= 7) {
      badges.add(
        const ApiSocialBadge(
          id: 'streak-7',
          title: 'Semana imparable',
          icon: 'tendencia',
        ),
      );
    }
    if (bestStreak >= 30 || completedCount >= 30) {
      badges.add(
        const ApiSocialBadge(
          id: 'consistency-30',
          title: 'Constancia 30d',
          icon: 'confirmado',
        ),
      );
    }
    if ((overview?.friends.isNotEmpty ?? false)) {
      badges.add(
        const ApiSocialBadge(
          id: 'social-team',
          title: 'Red activa',
          icon: 'amigos',
        ),
      );
    }
    if ((overview?.challenges.any((c) => c.status == 'completed') ?? false)) {
      badges.add(
        const ApiSocialBadge(
          id: 'challenge-win',
          title: 'Reto superado',
          icon: 'trofeo',
        ),
      );
    }
    return badges;
  }

  bool isHabitShared(String habitId) =>
      socialOverview?.sharedHabitIds.contains(habitId) ?? false;
  String get activeTimeZone => profile?.timeZone ?? preferredTimeZone;
  String get newHabitTimeZone => _overrideNewHabitTimeZone ?? activeTimeZone;
  DateTime get _now => (_clock ?? DateTime.now)();
  String get todayBusinessDate => businessDateForZone(_now, activeTimeZone);

  void setPreferredTimeZone(String timeZone) {
    if (timeZone.isEmpty) return;
    preferredTimeZone = timeZone;
    _overrideNewHabitTimeZone = timeZone;
    _safeNotify();
  }

  ApiHabitMetrics? metricsForHabit(String id) => _habitMetrics[id];

  ApiCheckIn? checkInForHabitOnDate(String habitId, String businessDate) =>
      _checkInsByHabitAndDate[habitId]?[businessDate];

  double valueForHabitOnDate(String habitId, String businessDate) =>
      _checkInsByHabitAndDate[habitId]?[businessDate]?.value ?? 0;

  String todayBusinessDateForHabit(String habitId) {
    final zone = _apiHabits[habitId]?.timeZone ?? activeTimeZone;
    return businessDateForZone(_now, zone);
  }

  List<String> eligibleDatesForHabit(String id, {int maxDays = 7}) {
    final h = _apiHabits[id];
    if (h == null) return const [];
    final hToday = businessDateForZone(_now, h.timeZone);
    final result = <String>[];
    for (var offset = 0; offset < maxDays; offset++) {
      final candidate = addBusinessDays(hToday, -offset);
      // Version-1 habits have no revision before effectiveFrom (API returns 422 NO_EFFECTIVE_REVISION).
      if (h.version == 1 && candidate.compareTo(h.effectiveFrom) < 0) {
        continue;
      }
      final parsed = DateTime.tryParse(candidate);
      if (parsed == null) continue;
      if (h.weekdays.contains(parsed.weekday)) {
        result.add(candidate);
      }
    }
    return result;
  }

  List<PrototypeHabit> get habits => List.unmodifiable(_habits);
  List<PrototypeEntry> get entries => isConnected
      ? List.unmodifiable(_connectedEntries)
      : List.unmodifiable(_entries.values.toList().reversed);

  PrototypeHabit habit(String id) =>
      _habits.firstWhere((habit) => habit.id == id);

  PrototypeHabit? habitOrNull(String id) {
    for (final item in _habits) {
      if (item.id == id) return item;
    }
    return null;
  }

  void _safeNotify() {
    if (!_disposed) notifyListeners();
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null || loading) return;
    loading = true;
    errorMessage = null;
    _safeNotify();
    try {
      ApiProfile resolvedProfile;
      try {
        resolvedProfile = await api.getProfile();
      } on MobileApiException catch (error) {
        if (error.status == 403) {
          resolvedProfile = await api.provisionProfile(
            timeZone: preferredTimeZone,
          );
        } else {
          rethrow;
        }
      }
      if (_disposed) return;
      profile = resolvedProfile;

      final remoteHabits = await api.listAllHabits();
      if (_disposed) return;

      final now = _now;
      final checkInLists = await Future.wait(
        remoteHabits.map((h) {
          final hToday = businessDateForZone(now, h.timeZone);
          final hFrom = addBusinessDays(hToday, -29);
          return api.listCheckIns(habitId: h.id, from: hFrom, to: hToday);
        }),
      );
      if (_disposed) return;

      _habits.clear();
      _apiHabits.clear();
      _todayCheckIns.clear();
      _checkInsByHabitAndDate.clear();
      _habitMetrics.clear();
      final collectedEntries = <({String recordedAt, PrototypeEntry entry})>[];

      for (var i = 0; i < remoteHabits.length; i++) {
        final h = remoteHabits[i];
        final list = checkInLists[i];
        _apiHabits[h.id] = h;
        final dateMap = <String, ApiCheckIn>{};
        _checkInsByHabitAndDate[h.id] = dateMap;
        final hToday = businessDateForZone(now, h.timeZone);
        ApiCheckIn? todayRecord;
        for (final checkIn in list) {
          dateMap[checkIn.businessDate] = checkIn;
          if (checkIn.businessDate == hToday) {
            todayRecord = checkIn;
          }
          collectedEntries.add((
            recordedAt: checkIn.recordedAt,
            entry: PrototypeEntry(
              habitId: h.id,
              name: h.name,
              value: checkIn.value,
              unit: h.unit,
              date: checkIn.businessDate,
            ),
          ));
        }
        if (todayRecord != null) {
          _todayCheckIns[h.id] = todayRecord;
        }
        _habits.add(
          PrototypeHabit(
            id: h.id,
            name: h.name,
            target: h.targetValue,
            unit: h.unit,
            value: todayRecord?.value ?? 0,
            icon: _iconForHabit(h.name, h.unit),
            paused: h.status == 'paused',
            archived: h.status == 'archived',
            days: h.weekdays,
            timeZone: h.timeZone,
            effectiveFrom: h.effectiveFrom,
            version: h.version,
          ),
        );
      }

      collectedEntries.sort((a, b) => b.recordedAt.compareTo(a.recordedAt));
      _connectedEntries
        ..clear()
        ..addAll(collectedEntries.map((item) => item.entry));

      final pToday = businessDateForZone(now, resolvedProfile.timeZone);
      final trends = await Future.wait([
        api.getTrends(
          from: addBusinessDays(pToday, -6),
          to: pToday,
          bucket: 'day',
        ),
        api.getTrends(
          from: addBusinessDays(pToday, -27),
          to: pToday,
          bucket: 'week',
        ),
      ]);
      if (_disposed) return;
      weeklyTrends = trends[0];
      monthlyTrends = trends[1];

      try {
        dashboardProgress = await api.getDashboardProgress(
          from: addBusinessDays(pToday, -29),
          to: pToday,
        );
      } on MobileApiException catch (error) {
        if (error.kind == 'session') rethrow;
        dashboardProgress = null;
      }

      try {
        assistantConsent = await api.getAssistantConsent();
      } on MobileApiException catch (error) {
        if (error.kind == 'session') rethrow;
      }

      final metricsList = await Future.wait(
        remoteHabits.map((h) async {
          final hToday = businessDateForZone(now, h.timeZone);
          final hFrom = addBusinessDays(hToday, -29);
          try {
            return await api.getHabitMetrics(
              habitId: h.id,
              from: hFrom,
              to: hToday,
            );
          } on MobileApiException catch (error) {
            if (error.kind == 'session') rethrow;
            return null;
          }
        }),
      );
      if (_disposed) return;
      for (var i = 0; i < remoteHabits.length; i++) {
        final metrics = metricsList[i];
        if (metrics != null) {
          _habitMetrics[remoteHabits[i].id] = metrics;
        }
      }

      await _refreshSocialInternal(api, reportError: false);
    } on MobileApiException catch (error) {
      if (!_disposed) errorMessage = error.userMessage;
    } on Exception {
      if (!_disposed) {
        errorMessage = 'No se pudo sincronizar con la API. Inténtalo de nuevo.';
      }
    } finally {
      if (!_disposed) {
        loading = false;
        _safeNotify();
      }
    }
  }

  Future<bool> submitHabit({
    String? id,
    required String name,
    required double target,
    required String unit,
    required List<int> days,
    String? idempotencyKey,
    bool? shareWithFriends,
  }) async {
    final api = _api;
    if (api == null) {
      save(id: id, name: name, target: target, unit: unit, days: days);
      return true;
    }
    if (saving) return false;
    saving = true;
    errorMessage = null;
    _safeNotify();
    try {
      String targetHabitId;
      if (id == null) {
        final created = await api.createHabit(
          name: name,
          targetValue: target,
          unit: unit,
          weekdays: days,
          timeZone: newHabitTimeZone,
          effectiveFrom: businessDateForZone(_now, newHabitTimeZone),
          idempotencyKey: idempotencyKey,
        );
        targetHabitId = created.id;
      } else {
        final current = _apiHabits[id];
        if (current == null) {
          throw const MobileApiException(kind: 'http', status: 404);
        }
        final patched = await api.patchHabit(
          current: current,
          todayBusinessDate: businessDateForZone(_now, current.timeZone),
          name: name,
          targetValue: target,
          unit: unit,
          weekdays: days,
        );
        targetHabitId = patched.id;
      }
      if (shareWithFriends != null &&
          shareWithFriends != isHabitShared(targetHabitId)) {
        await api.setHabitSharing(
          habitId: targetHabitId,
          shared: shareWithFriends,
        );
      }
      saving = false;
      await refresh();
      return errorMessage == null;
    } on MobileApiException catch (error) {
      errorMessage = error.userMessage;
      return false;
    } finally {
      saving = false;
      _safeNotify();
    }
  }

  Future<bool> submitCheckIn(
    String id,
    double value, {
    String? businessDate,
  }) async {
    final api = _api;
    if (api == null) {
      setValue(id, value);
      return true;
    }
    if (saving) return false;
    final current = _apiHabits[id];
    if (current == null) return false;
    saving = true;
    errorMessage = null;
    _safeNotify();
    try {
      final today = businessDateForZone(_now, current.timeZone);
      final targetDate = businessDate ?? today;
      final existing =
          _checkInsByHabitAndDate[id]?[targetDate] ??
          (targetDate == today ? _todayCheckIns[id] : null);
      await api.recordCheckIn(
        habit: current,
        value: value,
        existingToday: existing,
        targetBusinessDate: targetDate,
        nowUtc: _now,
      );
      saving = false;
      await refresh();
      return errorMessage == null;
    } on MobileApiException catch (error) {
      errorMessage = error.userMessage;
      return false;
    } finally {
      saving = false;
      _safeNotify();
    }
  }

  Future<bool> submitPauseToggle(String id) async {
    final api = _api;
    if (api == null) {
      pause(id);
      return true;
    }
    if (saving) return false;
    final current = _apiHabits[id];
    if (current == null || current.status == 'archived') return false;
    saving = true;
    errorMessage = null;
    _safeNotify();
    try {
      await api.patchHabit(
        current: current,
        todayBusinessDate: businessDateForZone(_now, current.timeZone),
        status: current.status == 'paused' ? 'active' : 'paused',
      );
      saving = false;
      await refresh();
      return errorMessage == null;
    } on MobileApiException catch (error) {
      errorMessage = error.userMessage;
      return false;
    } finally {
      saving = false;
      _safeNotify();
    }
  }

  Future<bool> submitArchive(String id) async {
    final api = _api;
    if (api == null) {
      archive(id);
      return true;
    }
    if (saving) return false;
    final current = _apiHabits[id];
    if (current == null) return false;
    saving = true;
    errorMessage = null;
    _safeNotify();
    try {
      await api.patchHabit(
        current: current,
        todayBusinessDate: businessDateForZone(_now, current.timeZone),
        status: 'archived',
      );
      saving = false;
      await refresh();
      return errorMessage == null;
    } on MobileApiException catch (error) {
      errorMessage = error.userMessage;
      return false;
    } finally {
      saving = false;
      _safeNotify();
    }
  }

  void save({
    String? id,
    required String name,
    required double target,
    required String unit,
    required List<int> days,
  }) {
    if (name.trim().length < 3 ||
        name.trim().length > 60 ||
        !target.isFinite ||
        target <= 0 ||
        unit.trim().isEmpty ||
        days.isEmpty ||
        days.any((day) => day < 1 || day > 7)) {
      return;
    }
    if (id == null) {
      _habits.add(
        PrototypeHabit(
          id: 'local-${++_sequence}',
          name: name.trim(),
          target: target,
          unit: unit.trim(),
          icon: Icons.checklist_rounded,
          days: List.unmodifiable(days),
        ),
      );
    } else {
      final index = _habits.indexWhere((habit) => habit.id == id);
      if (index < 0 || _habits[index].archived) return;
      _habits[index] = _habits[index].copyWith(
        name: name.trim(),
        target: target,
        unit: unit.trim(),
        days: List.unmodifiable(days),
      );
    }
    _safeNotify();
  }

  void setValue(String id, double value) {
    final index = _habits.indexWhere((habit) => habit.id == id);
    if (index < 0 ||
        !value.isFinite ||
        value < 0 ||
        _habits[index].paused ||
        _habits[index].archived) {
      return;
    }
    final habit = _habits[index];
    _habits[index] = habit.copyWith(value: value);
    _entries[id] = PrototypeEntry(
      habitId: id,
      name: habit.name,
      value: value,
      unit: habit.unit,
    );
    _safeNotify();
  }

  void pause(String id) {
    final index = _habits.indexWhere((habit) => habit.id == id);
    if (index < 0 || _habits[index].archived) return;
    _habits[index] = _habits[index].copyWith(paused: !_habits[index].paused);
    _safeNotify();
  }

  void archive(String id) {
    final index = _habits.indexWhere((habit) => habit.id == id);
    if (index < 0) return;
    _habits[index] = _habits[index].copyWith(archived: true);
    _safeNotify();
  }

  void setIncludeHabitContext(bool value) {
    includeHabitContext = value;
    _safeNotify();
  }

  void clearAssistantConversation() {
    _assistantMessages.clear();
    assistantError = null;
    _safeNotify();
  }

  Future<bool> updateAssistantConsent(bool granted) async {
    final api = _api;
    if (api == null || assistantConsentSaving) return false;
    assistantConsentSaving = true;
    assistantError = null;
    _safeNotify();
    try {
      assistantConsent = await api.setAssistantConsent(granted: granted);
      if (!granted) {
        _assistantMessages.clear();
      }
      return true;
    } on MobileApiException catch (error) {
      assistantError = error.userMessage;
      return false;
    } on Exception {
      assistantError = 'No se pudo actualizar el consentimiento del asistente.';
      return false;
    } finally {
      assistantConsentSaving = false;
      _safeNotify();
    }
  }

  Future<bool> sendAssistantPrompt(String rawText) async {
    final api = _api;
    final trimmed = rawText.trim();
    if (api == null ||
        assistantSending ||
        trimmed.isEmpty ||
        trimmed.length > 1000) {
      return false;
    }
    final userItem = AssistantMessageItem(
      id: 'msg-${++_sequence}',
      role: 'user',
      text: trimmed,
    );
    _assistantMessages.add(userItem);
    assistantSending = true;
    assistantError = null;
    _safeNotify();

    try {
      final window = _assistantMessages.length > 10
          ? _assistantMessages.sublist(_assistantMessages.length - 10)
          : _assistantMessages;
      final turns = window
          .map((item) => ApiAssistantTurn(role: item.role, text: item.text))
          .toList(growable: false);

      final reply = await api.sendAssistantMessage(
        messages: turns,
        includeHabitContext: includeHabitContext,
      );
      if (_disposed) return false;
      _assistantMessages.add(
        AssistantMessageItem(
          id: 'msg-${++_sequence}',
          role: 'assistant',
          text: reply.reply,
          draft: reply.draft,
          missingFields: reply.missingFields,
          outOfScope: reply.outOfScope,
          model: reply.model,
          contextUsed: reply.contextUsed,
          draftIdempotencyKey:
              reply.draft == null ? null : generateUuidV4(),
        ),
      );
      return true;
    } on MobileApiException catch (error) {
      _assistantMessages.remove(userItem);
      if (error.status == 403 && error.code == 'ASSISTANT_CONSENT_REQUIRED') {
        assistantConsent = const ApiAssistantConsent(
          granted: false,
          policyVersion: 'assistant-v1',
          updatedAt: null,
        );
      }
      assistantError = error.userMessage;
      return false;
    } on Exception {
      _assistantMessages.remove(userItem);
      assistantError =
          'No se pudo consultar al asistente. Puedes crear el hábito manualmente.';
      return false;
    } finally {
      assistantSending = false;
      _safeNotify();
    }
  }

  void discardAssistantDraft(String messageId) {
    final index = _assistantMessages.indexWhere((item) => item.id == messageId);
    if (index < 0 || _assistantMessages[index].draft == null) return;
    _assistantMessages[index] = _assistantMessages[index].copyWith(
      draftState: AssistantDraftState.discarded,
    );
    _safeNotify();
  }

  void markAssistantDraftSaved(String messageId) {
    final index = _assistantMessages.indexWhere((item) => item.id == messageId);
    if (index < 0 || _assistantMessages[index].draft == null) return;
    _assistantMessages[index] = _assistantMessages[index].copyWith(
      draftState: AssistantDraftState.saved,
    );
    _safeNotify();
  }

  Future<bool> confirmAssistantDraft(String messageId) async {
    final index = _assistantMessages.indexWhere((item) => item.id == messageId);
    if (index < 0) return false;
    final item = _assistantMessages[index];
    final draft = item.draft;
    if (draft == null || item.draftState != AssistantDraftState.pending) {
      return false;
    }
    final ok = await submitHabit(
      name: draft.name,
      target: draft.targetValue,
      unit: draft.unit,
      days: draft.weekdays,
      idempotencyKey: item.draftIdempotencyKey,
    );
    if (ok) {
      markAssistantDraftSaved(messageId);
    } else if (errorMessage != null) {
      assistantError = errorMessage;
      _safeNotify();
    }
    return ok;
  }

  Future<void> _refreshSocialInternal(
    MobileApiClient api, {
    required bool reportError,
  }) async {
    try {
      var overview = await api.getSocialOverview();
      if (_disposed) return;

      final identity = api.session.userIdentity;
      var bestStreak = 0;
      for (final m in _habitMetrics.values) {
        if (m.longestStreak > bestStreak) bestStreak = m.longestStreak;
      }
      final completedCount = _connectedEntries
          .where((e) => e.value > 0)
          .length;
      final derivedXp = completedCount * 25 + bestStreak * 15;
      final derivedLevel = 1 + (derivedXp ~/ 100);

      final needsName =
          identity != null &&
          overview.profile.displayName == 'Usuario Quantify' &&
          identity.displayName.trim().isNotEmpty &&
          identity.displayName != 'Usuario Quantify';
      final needsAvatar =
          identity != null &&
          overview.profile.avatarDataUrl == null &&
          identity.pictureUrl != null;
      final email = identity?.email?.trim();
      final identityKey =
          '${identity?.displayName ?? ''}|${email ?? ''}|${identity?.pictureUrl ?? ''}|$bestStreak|$derivedLevel|$derivedXp';
      final needsEmailSync =
          email != null &&
          email.isNotEmpty &&
          _syncedIdentityKey != identityKey;
      final needsStatsSync =
          bestStreak > overview.profile.bestStreak ||
          derivedLevel > overview.profile.level ||
          derivedXp > overview.profile.xp;
      final unlocked = computedUnlockedBadges(
        bestStreak: bestStreak,
        completedCount: completedCount,
        overview: overview,
      );
      final needsBadgesSync =
          unlocked.length > overview.profile.unlockedBadges.length ||
          unlocked.length > overview.profile.achievementsCount;

      if (needsName ||
          needsAvatar ||
          needsEmailSync ||
          needsStatsSync ||
          needsBadgesSync) {
        try {
          final updatedCard = await api.updateSocialProfile(
            displayName: needsName ? identity.displayName : null,
            emailLookup: email != null && email.isNotEmpty ? email : null,
            avatarDataUrl: needsAvatar ? identity.pictureUrl : null,
            bestStreak: bestStreak > overview.profile.bestStreak
                ? bestStreak
                : null,
            level: derivedLevel > overview.profile.level ? derivedLevel : null,
            xp: derivedXp > overview.profile.xp ? derivedXp : null,
            unlockedBadges: needsBadgesSync ? unlocked : null,
            achievementsCount: needsBadgesSync ? unlocked.length : null,
          );
          if (_disposed) return;
          _syncedIdentityKey = identityKey;
          overview = ApiSocialOverview(
            profile: updatedCard,
            friends: overview.friends,
            incomingRequests: overview.incomingRequests,
            outgoingRequests: overview.outgoingRequests,
            leaderboard: overview.leaderboard,
            challenges: overview.challenges,
            feed: overview.feed,
            nudges: overview.nudges,
            sharedHabitIds: overview.sharedHabitIds,
          );
        } on MobileApiException catch (error) {
          if (error.kind == 'session') rethrow;
        }
      }

      socialOverview = overview;
      if (reportError) socialError = null;
    } on MobileApiException catch (error) {
      if (error.kind == 'session') rethrow;
      if (reportError && !_disposed) socialError = error.userMessage;
    } on Exception {
      if (reportError && !_disposed) {
        socialError = 'No se pudo cargar la red social en este momento.';
      }
    }
  }

  Future<void> refreshSocial() async {
    final api = _api;
    if (api == null || socialLoading) return;
    socialLoading = true;
    socialError = null;
    _safeNotify();
    try {
      await _refreshSocialInternal(api, reportError: true);
    } finally {
      if (!_disposed) {
        socialLoading = false;
        _safeNotify();
      }
    }
  }

  Future<bool> _runSocialMutation(
    Future<void> Function(MobileApiClient api) action, {
    bool reloadAfter = true,
  }) async {
    final api = _api;
    if (api == null || socialBusy) return false;
    socialBusy = true;
    socialError = null;
    _safeNotify();
    try {
      await action(api);
      if (reloadAfter) {
        await _refreshSocialInternal(api, reportError: true);
      }
      return true;
    } on MobileApiException catch (error) {
      if (!_disposed) socialError = error.userMessage;
      return false;
    } on Exception {
      if (!_disposed) {
        socialError = 'No se pudo completar la operación social.';
      }
      return false;
    } finally {
      if (!_disposed) {
        socialBusy = false;
        _safeNotify();
      }
    }
  }

  Future<bool> updateMySocialProfile({
    String? displayName,
    String? bio,
    String? occupation,
    String? institution,
    String? bannerPreset,
    List<ApiSocialBadge>? showcaseBadges,
  }) => _runSocialMutation((api) async {
    await api.updateSocialProfile(
      displayName: displayName,
      bio: bio,
      occupation: occupation,
      institution: institution,
      bannerPreset: bannerPreset,
      showcaseBadges: showcaseBadges,
    );
  });

  Future<void> searchUsers(String query) async {
    final api = _api;
    final trimmed = query.trim();
    if (api == null || trimmed.length < 2) {
      socialSearchResults = const [];
      socialSearching = false;
      _safeNotify();
      return;
    }
    socialSearching = true;
    socialError = null;
    _safeNotify();
    try {
      socialSearchResults = await api.searchSocialUsers(trimmed);
    } on MobileApiException catch (error) {
      if (!_disposed) socialError = error.userMessage;
    } on Exception {
      if (!_disposed) socialError = 'No se pudo buscar usuarios.';
    } finally {
      if (!_disposed) {
        socialSearching = false;
        _safeNotify();
      }
    }
  }

  Future<ApiSocialProfileCard?> loadUserProfile(String userId) async {
    final api = _api;
    if (api == null) return null;
    try {
      return await api.getSocialUserProfile(userId);
    } on MobileApiException catch (error) {
      if (!_disposed) {
        socialError = error.userMessage;
        _safeNotify();
      }
      return null;
    }
  }

  Future<bool> sendFriendRequestByCodeOrId({
    String? friendCode,
    String? targetId,
    String? query,
  }) => _runSocialMutation((api) async {
    final trimmedCode = friendCode?.trim();
    final trimmedQuery = query?.trim();
    final isEmailInCode =
        trimmedCode != null && trimmedCode.contains('@');
    await api.sendFriendRequest(
      friendCode: isEmailInCode ? null : trimmedCode,
      targetId: targetId,
      query: trimmedQuery?.isNotEmpty == true
          ? trimmedQuery
          : (isEmailInCode ? trimmedCode : null),
    );
    socialSearchResults = const [];
  });

  Future<bool> respondToFriendRequest(String requestId, String action) =>
      _runSocialMutation((api) async {
        await api.respondFriendRequest(requestId: requestId, action: action);
      });

  Future<bool> removeFriendById(String friendId) =>
      _runSocialMutation((api) async {
        await api.removeFriend(friendId);
      });

  Future<bool> toggleHabitSharing(String habitId, bool shared) =>
      _runSocialMutation((api) async {
        final ids = await api.setHabitSharing(habitId: habitId, shared: shared);
        final current = socialOverview;
        if (current != null) {
          socialOverview = ApiSocialOverview(
            profile: current.profile,
            friends: current.friends,
            incomingRequests: current.incomingRequests,
            outgoingRequests: current.outgoingRequests,
            leaderboard: current.leaderboard,
            challenges: current.challenges,
            feed: current.feed,
            nudges: current.nudges,
            sharedHabitIds: ids,
          );
        }
      }, reloadAfter: false);

  Future<bool> createChallenge({
    required String title,
    String description = '',
    required String habitName,
    required double targetValue,
    required String unit,
    required int durationDays,
    required List<String> inviteeIds,
  }) => _runSocialMutation((api) async {
    await api.createSocialChallenge(
      title: title,
      description: description,
      habitName: habitName,
      targetValue: targetValue,
      unit: unit,
      durationDays: durationDays,
      inviteeIds: inviteeIds,
    );
  });

  Future<bool> respondToChallenge(String challengeId, String action) =>
      _runSocialMutation((api) async {
        await api.respondSocialChallenge(
          challengeId: challengeId,
          action: action,
        );
      });

  Future<bool> logChallengeProgress(String challengeId, double value) =>
      _runSocialMutation((api) async {
        await api.recordSocialChallengeProgress(
          challengeId: challengeId,
          value: value,
          businessDate: todayBusinessDate,
        );
      });

  Future<bool> publishPost({
    String kind = 'checkin',
    required String title,
    String body = '',
    String? habitName,
    String? metricLabel,
    String? imageDataUrl,
  }) => _runSocialMutation((api) async {
    await api.publishSocialFeedPost(
      kind: kind,
      title: title,
      body: body,
      habitName: habitName,
      metricLabel: metricLabel,
      imageDataUrl: imageDataUrl,
    );
  });

  Future<bool> toggleReaction(String postId, String emoji) async {
    final api = _api;
    if (api == null || socialBusy) return false;
    final previous = socialOverview;
    if (previous != null) {
      final updatedFeed = previous.feed
          .map((post) {
            if (post.id != postId) return post;
            final counts = Map<String, int>.from(post.reactionCounts);
            final hadSame = post.myReaction == emoji;
            if (post.myReaction != null &&
                counts.containsKey(post.myReaction)) {
              final cur = counts[post.myReaction!] ?? 0;
              counts[post.myReaction!] = cur > 0 ? cur - 1 : 0;
            }
            if (!hadSame) {
              counts[emoji] = (counts[emoji] ?? 0) + 1;
            }
            return ApiSocialFeedPost(
              id: post.id,
              authorId: post.authorId,
              authorName: post.authorName,
              authorAvatarDataUrl: post.authorAvatarDataUrl,
              authorBannerPreset: post.authorBannerPreset,
              authorLevel: post.authorLevel,
              kind: post.kind,
              title: post.title,
              body: post.body,
              habitName: post.habitName,
              metricLabel: post.metricLabel,
              imageDataUrl: post.imageDataUrl,
              createdAt: post.createdAt,
              reactionCounts: Map.unmodifiable(counts),
              myReaction: hadSame ? null : emoji,
              comments: post.comments,
            );
          })
          .toList(growable: false);
      socialOverview = ApiSocialOverview(
        profile: previous.profile,
        friends: previous.friends,
        incomingRequests: previous.incomingRequests,
        outgoingRequests: previous.outgoingRequests,
        leaderboard: previous.leaderboard,
        challenges: previous.challenges,
        feed: updatedFeed,
        nudges: previous.nudges,
        sharedHabitIds: previous.sharedHabitIds,
      );
      _safeNotify();
    }

    socialBusy = true;
    socialError = null;
    try {
      await api.toggleSocialReaction(postId: postId, emoji: emoji);
      return true;
    } on MobileApiException catch (error) {
      if (!_disposed) {
        socialOverview = previous;
        socialError = error.userMessage;
      }
      return false;
    } on Exception {
      if (!_disposed) {
        socialOverview = previous;
        socialError = 'No se pudo actualizar la reacción.';
      }
      return false;
    } finally {
      if (!_disposed) {
        socialBusy = false;
        _safeNotify();
      }
    }
  }

  Future<bool> commentOnPost(String postId, String body) =>
      _runSocialMutation((api) async {
        await api.addSocialComment(postId: postId, body: body);
      });

  Future<bool> sendNudgeToFriend({
    required String recipientId,
    String? challengeId,
    String? message,
  }) => _runSocialMutation((api) async {
    await api.sendSocialNudge(
      recipientId: recipientId,
      challengeId: challengeId,
      message: message,
    );
  });

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

class PrototypeScope extends InheritedNotifier<PrototypeModel> {
  const PrototypeScope({
    super.key,
    required PrototypeModel model,
    required super.child,
  }) : super(notifier: model);

  static PrototypeModel of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PrototypeScope>()!.notifier!;

  static PrototypeModel? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PrototypeScope>()?.notifier;
}
