import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';

import '../identity/mobile_session.dart';
import 'http_transport.dart';

class MobileApiConfig {
  const MobileApiConfig({required this.baseUrl, this.usbDebug = false});

  factory MobileApiConfig.environment() => const MobileApiConfig(
    baseUrl: String.fromEnvironment('API_BASE_URL'),
    usbDebug: bool.fromEnvironment('OIDC_USB_DEBUG'),
  );

  final String baseUrl;
  final bool usbDebug;

  String get normalizedBaseUrl =>
      baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;

  Uri? get _uri => Uri.tryParse(normalizedBaseUrl);

  bool get insecureLoopback {
    final uri = _uri;
    return kDebugMode &&
        usbDebug &&
        uri != null &&
        uri.scheme == 'http' &&
        uri.host == 'localhost';
  }

  bool get valid {
    final uri = _uri;
    return uri != null &&
        uri.host.isNotEmpty &&
        uri.userInfo.isEmpty &&
        !uri.hasQuery &&
        !uri.hasFragment &&
        uri.path.endsWith('/api/v1') &&
        (uri.scheme == 'https' || insecureLoopback);
  }
}

class MobileApiException implements Exception {
  const MobileApiException({
    required this.kind,
    this.status,
    this.code,
  });

  final String kind;
  final int? status;
  final String? code;

  String get userMessage {
    if (kind == 'session' || status == 401) {
      return 'Tu sesión venció. Inicia sesión de nuevo con Keycloak.';
    }
    if (status == 503 && code == 'REVIEW_WRITES_DISABLED') {
      return 'Las escrituras están desactivadas en la API (CORE_REVIEW_WRITES_ENABLED=0).';
    }
    if (status == 503 && code == 'ASSISTANT_UNAVAILABLE') {
      return 'El asistente Gemini no está disponible en este momento. Puedes crear tu hábito manualmente.';
    }
    if (status == 400) {
      if (code == 'TARGET_USER_OR_CODE_REQUIRED') {
        return 'Indica un código QC-XXXXXX o selecciona un usuario válido.';
      }
      if (code == 'INVALID_FRIENDSHIP_ACTION' ||
          code == 'INVALID_CHALLENGE_ACTION') {
        return 'La acción seleccionada no es válida.';
      }
    }
    if (status == 403) {
      if (code == 'ASSISTANT_CONSENT_REQUIRED') {
        return 'Activa primero tu consentimiento para usar el asistente de hábitos.';
      }
      if (code == 'FORBIDDEN_FRIEND_REQUEST') {
        return 'No tienes permiso para responder esa solicitud de amistad.';
      }
      if (code == 'CHALLENGE_INVITEE_NOT_FRIEND') {
        return 'Solo puedes invitar a amigos aceptados en tus retos.';
      }
      if (code == 'CHALLENGE_INVITE_NOT_ACCEPTED') {
        return 'Acepta primero la invitación al reto antes de registrar avances.';
      }
      if (code == 'FORBIDDEN_POST_ACCESS') {
        return 'Solo puedes interactuar con publicaciones de tu red de amigos.';
      }
      if (code == 'NUDGE_REQUIRES_FRIENDSHIP') {
        return 'Solo puedes enviar ánimos a amigos aceptados.';
      }
      return 'Tu perfil no está activo en el servidor o fue suspendido.';
    }
    if (status == 404) {
      if (code == 'FRIEND_CODE_NOT_FOUND') {
        return 'No encontramos ningún usuario con ese código de amigo.';
      }
      if (code == 'SOCIAL_USER_NOT_FOUND') {
        return 'El usuario social solicitado no está disponible.';
      }
      if (code == 'FRIEND_REQUEST_NOT_FOUND') {
        return 'La solicitud de amistad ya no existe.';
      }
      if (code == 'CHALLENGE_NOT_FOUND') {
        return 'El reto solicitado no existe o ya no estás inscrito.';
      }
      if (code == 'POST_NOT_FOUND') {
        return 'La publicación ya no se encuentra disponible.';
      }
      return 'El recurso solicitado ya no está disponible para tu cuenta.';
    }
    if (status == 409) {
      if (code == 'HABIT_ARCHIVED') {
        return 'Este hábito está archivado y conserva su historial sin cambios.';
      }
      if (code == 'HABIT_NOT_ACTIVE') {
        return 'Solo puedes registrar avances en hábitos activos.';
      }
      return 'El registro cambió en otra operación. Actualiza e inténtalo de nuevo.';
    }
    if (status == 422) {
      if (code == 'UNSCHEDULED_BUSINESS_DATE') {
        return 'Hoy no está programado en los días de este hábito.';
      }
      if (code == 'INCONSISTENT_OCCURRENCE') {
        return 'La fecha elegida no coincide con el instante o zona horaria del hábito.';
      }
      if (code == 'NO_EFFECTIVE_REVISION') {
        return 'La fecha elegida es anterior al inicio o revisión vigente de este hábito.';
      }
      if (code == 'FUTURE_BUSINESS_DATE_NOT_ALLOWED') {
        return 'No se permite registrar avances en una fecha futura.';
      }
      if (code == 'CORRECTION_REASON_REQUIRED') {
        return 'Indica un motivo para corregir un registro existente.';
      }
      if (code == 'INVALID_PROGRESS_VALUE') {
        return 'Escribe un avance válido, mayor o igual a cero.';
      }
      if (code == 'FUTURE_REVISION_REQUIRED') {
        return 'Ya existe un cambio programado para la siguiente fecha. Refresca la rutina.';
      }
      if (code == 'QUANTITY_NOT_REPRESENTABLE') {
        return 'Usa hasta 3 decimales como máximo en la cantidad.';
      }
      if (code == 'INVALID_TIME_ZONE') {
        return 'La zona horaria configurada no es válida.';
      }
      if (code == 'INVALID_NAME') {
        return 'El nombre del hábito debe tener al menos 3 caracteres.';
      }
      if (code == 'INVALID_UNIT') {
        return 'Indica una unidad válida (máximo 40 caracteres).';
      }
      if (code == 'INVALID_EFFECTIVE_DATE') {
        return 'La fecha de inicio o vigencia del hábito no es válida.';
      }
      if (code == 'ASSISTANT_RESPONSE_BLOCKED') {
        return 'El asistente no pudo procesar esa solicitud por políticas de seguridad. Reformúlala sobre tus hábitos.';
      }
      if (code == 'INVALID_CONVERSATION_TURN') {
        return 'Escribe un mensaje válido para continuar la conversación.';
      }
      if (code == 'CANNOT_ADD_SELF_AS_FRIEND') {
        return 'No puedes enviarte una solicitud de amistad a ti mismo.';
      }
      if (code == 'INVALID_CHALLENGE_TITLE') {
        return 'El título (mínimo 3 caracteres) y el hábito del reto son obligatorios.';
      }
      if (code == 'INVALID_CHALLENGE_TARGET') {
        return 'La meta diaria del reto debe ser mayor que cero.';
      }
      if (code == 'INVALID_CHALLENGE_DURATION') {
        return 'La duración del reto debe estar entre 1 y 90 días.';
      }
      if (code == 'EMPTY_COMMENT') {
        return 'Escribe un comentario antes de enviarlo.';
      }
      if (code == 'CANNOT_NUDGE_SELF') {
        return 'No puedes enviarte un ánimo a ti mismo.';
      }
      return code != null
          ? 'La API rechazó los datos por una regla de negocio ($code).'
          : 'La API rechazó los datos por una regla de negocio.';
    }
    if (status == 429) {
      if (code == 'ASSISTANT_RATE_LIMITED') {
        return 'Alcanzaste el límite temporal de mensajes del asistente. Espera unos segundos o crea el hábito manualmente.';
      }
      return 'Demasiadas solicitudes seguidas. Espera unos segundos.';
    }
    if (kind == 'timeout') {
      return 'La API tardó demasiado en responder. Revisa tu conexión.';
    }
    if (kind == 'network') {
      return 'No se pudo conectar con la API. Verifica Docker y adb reverse tcp:3000.';
    }
    if (kind == 'response') {
      return 'La API devolvió una respuesta incompatible con el contrato.';
    }
    return 'No se pudo completar la operación${status != null ? ' (HTTP $status)' : ''}.';
  }
}

@immutable
class ApiProfile {
  const ApiProfile({
    required this.id,
    required this.timeZone,
    required this.roles,
    required this.status,
  });

  factory ApiProfile.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final timeZone = json['timeZone'];
    final status = json['status'];
    final rawRoles = json['roles'];
    if (id is! String ||
        timeZone is! String ||
        status is! String ||
        rawRoles is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiProfile(
      id: id,
      timeZone: timeZone,
      roles: rawRoles.whereType<String>().toList(growable: false),
      status: status,
    );
  }

  final String id;
  final String timeZone;
  final List<String> roles;
  final String status;
}

@immutable
class ApiHabit {
  const ApiHabit({
    required this.id,
    required this.name,
    required this.targetValue,
    required this.unit,
    required this.weekdays,
    required this.effectiveFrom,
    required this.timeZone,
    required this.status,
    required this.version,
  });

  factory ApiHabit.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final name = json['name'];
    final targetValue = json['targetValue'];
    final unit = json['unit'];
    final schedule = json['schedule'];
    final timeZone = json['timeZone'];
    final status = json['status'];
    final version = json['version'];
    if (id is! String ||
        name is! String ||
        targetValue is! num ||
        unit is! String ||
        schedule is! Map<String, dynamic> ||
        timeZone is! String ||
        status is! String ||
        version is! int) {
      throw const MobileApiException(kind: 'response');
    }
    final weekdays = schedule['weekdays'];
    final effectiveFrom = schedule['effectiveFrom'];
    if (weekdays is! List || effectiveFrom is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiHabit(
      id: id,
      name: name,
      targetValue: targetValue.toDouble(),
      unit: unit,
      weekdays: weekdays.whereType<num>().map((d) => d.toInt()).toList(growable: false),
      effectiveFrom: effectiveFrom,
      timeZone: timeZone,
      status: status,
      version: version,
    );
  }

  final String id;
  final String name;
  final double targetValue;
  final String unit;
  final List<int> weekdays;
  final String effectiveFrom;
  final String timeZone;
  final String status;
  final int version;
}

@immutable
class ApiCheckIn {
  const ApiCheckIn({
    required this.id,
    required this.habitId,
    required this.clientEventId,
    required this.businessDate,
    required this.occurredAt,
    required this.recordedAt,
    required this.timeZone,
    required this.value,
    required this.version,
    required this.progressStatus,
  });

  factory ApiCheckIn.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final habitId = json['habitId'];
    final clientEventId = json['clientEventId'];
    final businessDate = json['businessDate'];
    final occurredAt = json['occurredAt'];
    final recordedAt = json['recordedAt'];
    final timeZone = json['timeZone'];
    final value = json['value'];
    final version = json['version'];
    final progressStatus = json['progressStatus'];
    if (id is! String ||
        habitId is! String ||
        clientEventId is! String ||
        businessDate is! String ||
        occurredAt is! String ||
        recordedAt is! String ||
        timeZone is! String ||
        value is! num ||
        version is! int ||
        progressStatus is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiCheckIn(
      id: id,
      habitId: habitId,
      clientEventId: clientEventId,
      businessDate: businessDate,
      occurredAt: occurredAt,
      recordedAt: recordedAt,
      timeZone: timeZone,
      value: value.toDouble(),
      version: version,
      progressStatus: progressStatus,
    );
  }

  final String id;
  final String habitId;
  final String clientEventId;
  final String businessDate;
  final String occurredAt;
  final String recordedAt;
  final String timeZone;
  final double value;
  final int version;
  final String progressStatus;
}

@immutable
class ApiTrendPoint {
  const ApiTrendPoint({
    required this.from,
    required this.to,
    required this.opportunities,
    required this.completed,
    required this.completionRate,
  });

  factory ApiTrendPoint.fromJson(Map<String, dynamic> json) {
    final from = json['from'];
    final to = json['to'];
    final closed = json['closed'];
    if (from is! String || to is! String || closed is! Map<String, dynamic>) {
      throw const MobileApiException(kind: 'response');
    }
    final opportunities = closed['opportunities'];
    final completed = closed['completed'];
    final rate = closed['completionRate'];
    if (opportunities is! int ||
        completed is! int ||
        (rate != null && rate is! num)) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiTrendPoint(
      from: from,
      to: to,
      opportunities: opportunities,
      completed: completed,
      completionRate: (rate as num?)?.toDouble(),
    );
  }

  final String from;
  final String to;
  final int opportunities;
  final int completed;
  final double? completionRate;
}

String generateUuidV4([Random? random]) {
  final rng = random ?? Random.secure();
  final bytes = List<int>.generate(16, (_) => rng.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  String hex(int byte) => byte.toRadixString(16).padLeft(2, '0');
  final h = bytes.map(hex).toList(growable: false);
  return '${h.sublist(0, 4).join()}-'
      '${h.sublist(4, 6).join()}-'
      '${h.sublist(6, 8).join()}-'
      '${h.sublist(8, 10).join()}-'
      '${h.sublist(10, 16).join()}';
}

@immutable
class ApiHabitMetrics {
  const ApiHabitMetrics({
    required this.habitId,
    required this.from,
    required this.to,
    required this.timeZone,
    required this.ruleVersion,
    required this.eligiblePeriods,
    required this.completedPeriods,
    required this.completionRate,
    required this.currentStreak,
    required this.longestStreak,
    required this.noDataReason,
  });

  factory ApiHabitMetrics.fromJson(Map<String, dynamic> json) {
    final habitId = json['habitId'];
    final from = json['from'];
    final to = json['to'];
    final timeZone = json['timeZone'];
    final ruleVersion = json['ruleVersion'];
    final eligiblePeriods = json['eligiblePeriods'];
    final completedPeriods = json['completedPeriods'];
    final completionRate = json['completionRate'];
    final currentStreak = json['currentStreak'];
    final longestStreak = json['longestStreak'];
    final noDataReason = json['noDataReason'];
    if (habitId is! String ||
        from is! String ||
        to is! String ||
        timeZone is! String ||
        ruleVersion is! String ||
        eligiblePeriods is! int ||
        completedPeriods is! int ||
        (completionRate != null && completionRate is! num) ||
        currentStreak is! int ||
        longestStreak is! int ||
        (noDataReason != null && noDataReason is! String)) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiHabitMetrics(
      habitId: habitId,
      from: from,
      to: to,
      timeZone: timeZone,
      ruleVersion: ruleVersion,
      eligiblePeriods: eligiblePeriods,
      completedPeriods: completedPeriods,
      completionRate: (completionRate as num?)?.toDouble(),
      currentStreak: currentStreak,
      longestStreak: longestStreak,
      noDataReason: noDataReason as String?,
    );
  }

  final String habitId;
  final String from;
  final String to;
  final String timeZone;
  final String ruleVersion;
  final int eligiblePeriods;
  final int completedPeriods;
  final double? completionRate;
  final int currentStreak;
  final int longestStreak;
  final String? noDataReason;
}

@immutable
class ApiDashboardSummary {
  const ApiDashboardSummary({
    required this.opportunities,
    required this.recorded,
    required this.completed,
    required this.partial,
    required this.explicitZero,
    required this.missing,
    required this.completionRate,
    required this.coverageRate,
    required this.noDataReason,
  });

  factory ApiDashboardSummary.fromJson(Map<String, dynamic> json) {
    final opportunities = json['opportunities'];
    final recorded = json['recorded'];
    final completed = json['completed'];
    final partial = json['partial'];
    final explicitZero = json['explicitZero'];
    final missing = json['missing'];
    final completionRate = json['completionRate'];
    final coverageRate = json['coverageRate'];
    final noDataReason = json['noDataReason'];
    if (opportunities is! int ||
        recorded is! int ||
        completed is! int ||
        partial is! int ||
        explicitZero is! int ||
        missing is! int ||
        (completionRate != null && completionRate is! num) ||
        (coverageRate != null && coverageRate is! num) ||
        (noDataReason != null && noDataReason is! String)) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiDashboardSummary(
      opportunities: opportunities,
      recorded: recorded,
      completed: completed,
      partial: partial,
      explicitZero: explicitZero,
      missing: missing,
      completionRate: (completionRate as num?)?.toDouble(),
      coverageRate: (coverageRate as num?)?.toDouble(),
      noDataReason: noDataReason as String?,
    );
  }

  final int opportunities;
  final int recorded;
  final int completed;
  final int partial;
  final int explicitZero;
  final int missing;
  final double? completionRate;
  final double? coverageRate;
  final String? noDataReason;
}

@immutable
class ApiDashboardProgress {
  const ApiDashboardProgress({
    required this.closed,
    required this.open,
    required this.futureOpportunities,
  });

  factory ApiDashboardProgress.fromJson(Map<String, dynamic> json) {
    final closed = json['closed'];
    final open = json['open'];
    final futureOpportunities = json['futureOpportunities'];
    if (closed is! Map<String, dynamic> ||
        open is! Map<String, dynamic> ||
        futureOpportunities is! int) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiDashboardProgress(
      closed: ApiDashboardSummary.fromJson(closed),
      open: ApiDashboardSummary.fromJson(open),
      futureOpportunities: futureOpportunities,
    );
  }

  final ApiDashboardSummary closed;
  final ApiDashboardSummary open;
  final int futureOpportunities;
}

@immutable
class ApiAssistantConsent {
  const ApiAssistantConsent({
    required this.granted,
    required this.policyVersion,
    required this.updatedAt,
  });

  factory ApiAssistantConsent.fromJson(Map<String, dynamic> json) {
    final granted = json['granted'];
    final policyVersion = json['policyVersion'];
    final updatedAt = json['updatedAt'];
    if (granted is! bool ||
        policyVersion is! String ||
        policyVersion.isEmpty ||
        (updatedAt != null && updatedAt is! String)) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiAssistantConsent(
      granted: granted,
      policyVersion: policyVersion,
      updatedAt: updatedAt as String?,
    );
  }

  final bool granted;
  final String policyVersion;
  final String? updatedAt;
}

@immutable
class ApiHabitDraft {
  const ApiHabitDraft({
    required this.name,
    required this.targetValue,
    required this.unit,
    required this.weekdays,
    required this.rationale,
  });

  factory ApiHabitDraft.fromJson(Map<String, dynamic> json) {
    final name = json['name'];
    final targetValue = json['targetValue'];
    final unit = json['unit'];
    final weekdays = json['weekdays'];
    final rationale = json['rationale'];
    if (name is! String ||
        name.trim().length < 3 ||
        targetValue is! num ||
        !targetValue.isFinite ||
        targetValue <= 0 ||
        unit is! String ||
        unit.trim().isEmpty ||
        weekdays is! List ||
        rationale is! String ||
        rationale.trim().isEmpty) {
      throw const MobileApiException(kind: 'response');
    }
    final parsedDays = weekdays
        .whereType<num>()
        .map((d) => d.toInt())
        .where((d) => d >= 1 && d <= 7)
        .toSet()
        .toList(growable: false)
      ..sort();
    if (parsedDays.isEmpty) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiHabitDraft(
      name: name.trim(),
      targetValue: targetValue.toDouble(),
      unit: unit.trim(),
      weekdays: List.unmodifiable(parsedDays),
      rationale: rationale.trim(),
    );
  }

  final String name;
  final double targetValue;
  final String unit;
  final List<int> weekdays;
  final String rationale;
}

@immutable
class ApiAssistantTurn {
  const ApiAssistantTurn({required this.role, required this.text});

  final String role;
  final String text;

  Map<String, Object?> toJson() => {'role': role, 'text': text};
}

@immutable
class ApiAssistantReply {
  const ApiAssistantReply({
    required this.reply,
    required this.draft,
    required this.missingFields,
    required this.outOfScope,
    required this.model,
    required this.contextUsed,
    required this.generatedAt,
  });

  factory ApiAssistantReply.fromJson(Map<String, dynamic> json) {
    final reply = json['reply'];
    final rawDraft = json['draft'];
    final rawMissing = json['missingFields'];
    final outOfScope = json['outOfScope'];
    final model = json['model'];
    final contextUsed = json['contextUsed'];
    final generatedAt = json['generatedAt'];
    if (reply is! String ||
        reply.trim().isEmpty ||
        (rawDraft != null && rawDraft is! Map<String, dynamic>) ||
        rawMissing is! List ||
        outOfScope is! bool ||
        model is! String ||
        model.isEmpty ||
        contextUsed is! bool ||
        generatedAt is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiAssistantReply(
      reply: reply,
      draft: rawDraft == null
          ? null
          : ApiHabitDraft.fromJson(rawDraft as Map<String, dynamic>),
      missingFields: rawMissing.whereType<String>().toList(growable: false),
      outOfScope: outOfScope,
      model: model,
      contextUsed: contextUsed,
      generatedAt: generatedAt,
    );
  }

  final String reply;
  final ApiHabitDraft? draft;
  final List<String> missingFields;
  final bool outOfScope;
  final String model;
  final bool contextUsed;
  final String generatedAt;
}

@immutable
class ApiSocialBadge {
  const ApiSocialBadge({
    required this.id,
    required this.title,
    required this.icon,
  });

  factory ApiSocialBadge.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final title = json['title'];
    final icon = json['icon'];
    if (id is! String || title is! String || icon is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialBadge(id: id, title: title, icon: icon);
  }

  Map<String, Object?> toJson() => {'id': id, 'title': title, 'icon': icon};

  final String id;
  final String title;
  final String icon;
}

@immutable
class ApiSocialSharedHabit {
  const ApiSocialSharedHabit({
    required this.id,
    required this.name,
    required this.targetValue,
    required this.unit,
    required this.status,
    required this.valueToday,
    required this.currentStreak,
  });

  factory ApiSocialSharedHabit.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final name = json['name'];
    final targetValue = json['targetValue'];
    final unit = json['unit'];
    final status = json['status'];
    final valueToday = json['valueToday'];
    final currentStreak = json['currentStreak'];
    if (id is! String ||
        name is! String ||
        targetValue is! num ||
        unit is! String ||
        status is! String ||
        valueToday is! num ||
        currentStreak is! num) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialSharedHabit(
      id: id,
      name: name,
      targetValue: targetValue.toDouble(),
      unit: unit,
      status: status,
      valueToday: valueToday.toDouble(),
      currentStreak: currentStreak.toInt(),
    );
  }

  final String id;
  final String name;
  final double targetValue;
  final String unit;
  final String status;
  final double valueToday;
  final int currentStreak;
}

@immutable
class ApiSocialProfileCard {
  const ApiSocialProfileCard({
    required this.id,
    required this.friendCode,
    required this.displayName,
    required this.bio,
    required this.occupation,
    required this.institution,
    this.avatarDataUrl,
    required this.bannerPreset,
    this.bannerCustomUrl,
    required this.showcaseBadges,
    this.unlockedBadges = const [],
    required this.level,
    required this.xp,
    required this.achievementsCount,
    required this.bestStreak,
    this.relation,
    this.friendshipId,
    this.sharedHabits = const [],
    this.recentPosts = const [],
  });

  factory ApiSocialProfileCard.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final friendCode = json['friendCode'];
    final displayName = json['displayName'];
    final bio = json['bio'];
    final occupation = json['occupation'];
    final institution = json['institution'];
    final bannerPreset = json['bannerPreset'];
    final rawBadges = json['showcaseBadges'];
    final level = json['level'];
    final xp = json['xp'];
    final achievementsCount = json['achievementsCount'];
    final bestStreak = json['bestStreak'];
    if (id is! String ||
        friendCode is! String ||
        displayName is! String ||
        bio is! String ||
        occupation is! String ||
        institution is! String ||
        bannerPreset is! String ||
        rawBadges is! List ||
        level is! num ||
        xp is! num ||
        achievementsCount is! num ||
        bestStreak is! num) {
      throw const MobileApiException(kind: 'response');
    }
    final showcase = rawBadges
        .whereType<Map<String, dynamic>>()
        .map(ApiSocialBadge.fromJson)
        .toList(growable: false);
    final rawUnlocked = json['unlockedBadges'];
    final unlocked = rawUnlocked is List
        ? rawUnlocked
              .whereType<Map<String, dynamic>>()
              .map(ApiSocialBadge.fromJson)
              .toList(growable: false)
        : showcase;
    final rawShared = json['sharedHabits'];
    final rawRecentPosts = json['recentPosts'];
    return ApiSocialProfileCard(
      id: id,
      friendCode: friendCode,
      displayName: displayName,
      bio: bio,
      occupation: occupation,
      institution: institution,
      avatarDataUrl: json['avatarDataUrl'] as String?,
      bannerPreset: bannerPreset,
      bannerCustomUrl: json['bannerCustomUrl'] as String?,
      showcaseBadges: showcase,
      unlockedBadges: unlocked,
      level: level.toInt(),
      xp: xp.toInt(),
      achievementsCount: achievementsCount.toInt(),
      bestStreak: bestStreak.toInt(),
      relation: json['relation'] as String?,
      friendshipId: json['friendshipId'] as String?,
      sharedHabits: rawShared is List
          ? rawShared
                .whereType<Map<String, dynamic>>()
                .map(ApiSocialSharedHabit.fromJson)
                .toList(growable: false)
          : const [],
      recentPosts: rawRecentPosts is List
          ? rawRecentPosts
                .whereType<Map<String, dynamic>>()
                .map(ApiSocialFeedPost.fromJson)
                .toList(growable: false)
          : const [],
    );
  }

  final String id;
  final String friendCode;
  final String displayName;
  final String bio;
  final String occupation;
  final String institution;
  final String? avatarDataUrl;
  final String bannerPreset;
  final String? bannerCustomUrl;
  final List<ApiSocialBadge> showcaseBadges;
  final List<ApiSocialBadge> unlockedBadges;
  final int level;
  final int xp;
  final int achievementsCount;
  final int bestStreak;
  final String? relation;
  final String? friendshipId;
  final List<ApiSocialSharedHabit> sharedHabits;
  final List<ApiSocialFeedPost> recentPosts;
}

@immutable
class ApiSocialFriendRequest {
  const ApiSocialFriendRequest({
    required this.id,
    required this.direction,
    required this.status,
    required this.createdAt,
    required this.user,
  });

  factory ApiSocialFriendRequest.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final direction = json['direction'];
    final status = json['status'];
    final createdAt = json['createdAt'];
    final user = json['user'];
    if (id is! String ||
        direction is! String ||
        status is! String ||
        createdAt is! String ||
        user is! Map<String, dynamic>) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialFriendRequest(
      id: id,
      direction: direction,
      status: status,
      createdAt: createdAt,
      user: ApiSocialProfileCard.fromJson(user),
    );
  }

  final String id;
  final String direction;
  final String status;
  final String createdAt;
  final ApiSocialProfileCard user;
}

@immutable
class ApiSocialLeaderboardEntry {
  const ApiSocialLeaderboardEntry({
    required this.rank,
    required this.profileId,
    required this.displayName,
    this.avatarDataUrl,
    required this.friendCode,
    required this.level,
    required this.xp,
    required this.bestStreak,
    required this.weeklyCompletedCount,
    required this.challengesCompleted,
    required this.score,
    required this.isSelf,
  });

  factory ApiSocialLeaderboardEntry.fromJson(Map<String, dynamic> json) {
    final rank = json['rank'];
    final profileId = json['profileId'];
    final displayName = json['displayName'];
    final friendCode = json['friendCode'];
    final level = json['level'];
    final xp = json['xp'];
    final bestStreak = json['bestStreak'];
    final weeklyCompletedCount = json['weeklyCompletedCount'];
    final challengesCompleted = json['challengesCompleted'];
    final score = json['score'];
    final isSelf = json['isSelf'];
    if (rank is! num ||
        profileId is! String ||
        displayName is! String ||
        friendCode is! String ||
        level is! num ||
        xp is! num ||
        bestStreak is! num ||
        weeklyCompletedCount is! num ||
        challengesCompleted is! num ||
        score is! num ||
        isSelf is! bool) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialLeaderboardEntry(
      rank: rank.toInt(),
      profileId: profileId,
      displayName: displayName,
      avatarDataUrl: json['avatarDataUrl'] as String?,
      friendCode: friendCode,
      level: level.toInt(),
      xp: xp.toInt(),
      bestStreak: bestStreak.toInt(),
      weeklyCompletedCount: weeklyCompletedCount.toInt(),
      challengesCompleted: challengesCompleted.toInt(),
      score: score.toInt(),
      isSelf: isSelf,
    );
  }

  final int rank;
  final String profileId;
  final String displayName;
  final String? avatarDataUrl;
  final String friendCode;
  final int level;
  final int xp;
  final int bestStreak;
  final int weeklyCompletedCount;
  final int challengesCompleted;
  final int score;
  final bool isSelf;
}

@immutable
class ApiSocialChallengeParticipant {
  const ApiSocialChallengeParticipant({
    required this.profileId,
    required this.displayName,
    this.avatarDataUrl,
    required this.friendCode,
    required this.level,
    required this.status,
    required this.completedDays,
    required this.totalProgress,
    required this.progressPct,
    this.lastCheckInDate,
  });

  factory ApiSocialChallengeParticipant.fromJson(Map<String, dynamic> json) {
    final profileId = json['profileId'];
    final displayName = json['displayName'];
    final friendCode = json['friendCode'];
    final level = json['level'];
    final status = json['status'];
    final completedDays = json['completedDays'];
    final totalProgress = json['totalProgress'];
    final progressPct = json['progressPct'];
    if (profileId is! String ||
        displayName is! String ||
        friendCode is! String ||
        level is! num ||
        status is! String ||
        completedDays is! num ||
        totalProgress is! num ||
        progressPct is! num) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialChallengeParticipant(
      profileId: profileId,
      displayName: displayName,
      avatarDataUrl: json['avatarDataUrl'] as String?,
      friendCode: friendCode,
      level: level.toInt(),
      status: status,
      completedDays: completedDays.toInt(),
      totalProgress: totalProgress.toDouble(),
      progressPct: progressPct.toInt(),
      lastCheckInDate: json['lastCheckInDate'] as String?,
    );
  }

  final String profileId;
  final String displayName;
  final String? avatarDataUrl;
  final String friendCode;
  final int level;
  final String status;
  final int completedDays;
  final double totalProgress;
  final int progressPct;
  final String? lastCheckInDate;
}

@immutable
class ApiSocialChallenge {
  const ApiSocialChallenge({
    required this.id,
    required this.creatorId,
    required this.creatorName,
    required this.title,
    required this.description,
    required this.habitName,
    required this.targetValue,
    required this.unit,
    required this.durationDays,
    required this.startDate,
    required this.endDate,
    required this.status,
    required this.myStatus,
    this.winnerName,
    required this.participants,
  });

  factory ApiSocialChallenge.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final creatorId = json['creatorId'];
    final creatorName = json['creatorName'];
    final title = json['title'];
    final description = json['description'];
    final habitName = json['habitName'];
    final targetValue = json['targetValue'];
    final unit = json['unit'];
    final durationDays = json['durationDays'];
    final startDate = json['startDate'];
    final endDate = json['endDate'];
    final status = json['status'];
    final myStatus = json['myStatus'];
    final rawParticipants = json['participants'];
    if (id is! String ||
        creatorId is! String ||
        creatorName is! String ||
        title is! String ||
        description is! String ||
        habitName is! String ||
        targetValue is! num ||
        unit is! String ||
        durationDays is! num ||
        startDate is! String ||
        endDate is! String ||
        status is! String ||
        myStatus is! String ||
        rawParticipants is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialChallenge(
      id: id,
      creatorId: creatorId,
      creatorName: creatorName,
      title: title,
      description: description,
      habitName: habitName,
      targetValue: targetValue.toDouble(),
      unit: unit,
      durationDays: durationDays.toInt(),
      startDate: startDate,
      endDate: endDate,
      status: status,
      myStatus: myStatus,
      winnerName: json['winnerName'] as String?,
      participants: rawParticipants
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialChallengeParticipant.fromJson)
          .toList(growable: false),
    );
  }

  final String id;
  final String creatorId;
  final String creatorName;
  final String title;
  final String description;
  final String habitName;
  final double targetValue;
  final String unit;
  final int durationDays;
  final String startDate;
  final String endDate;
  final String status;
  final String myStatus;
  final String? winnerName;
  final List<ApiSocialChallengeParticipant> participants;
}

@immutable
class ApiSocialFeedComment {
  const ApiSocialFeedComment({
    required this.id,
    required this.postId,
    required this.authorId,
    required this.authorName,
    this.authorAvatarDataUrl,
    required this.body,
    required this.createdAt,
  });

  factory ApiSocialFeedComment.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final postId = json['postId'];
    final authorId = json['authorId'];
    final authorName = json['authorName'];
    final body = json['body'];
    final createdAt = json['createdAt'];
    if (id is! String ||
        postId is! String ||
        authorId is! String ||
        authorName is! String ||
        body is! String ||
        createdAt is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialFeedComment(
      id: id,
      postId: postId,
      authorId: authorId,
      authorName: authorName,
      authorAvatarDataUrl: json['authorAvatarDataUrl'] as String?,
      body: body,
      createdAt: createdAt,
    );
  }

  final String id;
  final String postId;
  final String authorId;
  final String authorName;
  final String? authorAvatarDataUrl;
  final String body;
  final String createdAt;
}

@immutable
class ApiSocialFeedPost {
  const ApiSocialFeedPost({
    required this.id,
    required this.authorId,
    required this.authorName,
    this.authorAvatarDataUrl,
    required this.authorBannerPreset,
    required this.authorLevel,
    required this.kind,
    required this.title,
    required this.body,
    this.habitName,
    this.metricLabel,
    this.imageDataUrl,
    required this.createdAt,
    required this.reactionCounts,
    this.myReaction,
    required this.comments,
  });

  factory ApiSocialFeedPost.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final authorId = json['authorId'];
    final authorName = json['authorName'];
    final authorBannerPreset = json['authorBannerPreset'];
    final authorLevel = json['authorLevel'];
    final kind = json['kind'];
    final title = json['title'];
    final body = json['body'];
    final createdAt = json['createdAt'];
    final rawCounts = json['reactionCounts'];
    final rawComments = json['comments'];
    if (id is! String ||
        authorId is! String ||
        authorName is! String ||
        authorBannerPreset is! String ||
        authorLevel is! num ||
        kind is! String ||
        title is! String ||
        body is! String ||
        createdAt is! String ||
        rawCounts is! Map<String, dynamic> ||
        rawComments is! List) {
      throw const MobileApiException(kind: 'response');
    }
    final counts = <String, int>{
      for (final key in const ['fire', 'clap', 'trophy', 'muscle'])
        key: (rawCounts[key] is num) ? (rawCounts[key] as num).toInt() : 0,
    };
    return ApiSocialFeedPost(
      id: id,
      authorId: authorId,
      authorName: authorName,
      authorAvatarDataUrl: json['authorAvatarDataUrl'] as String?,
      authorBannerPreset: authorBannerPreset,
      authorLevel: authorLevel.toInt(),
      kind: kind,
      title: title,
      body: body,
      habitName: json['habitName'] as String?,
      metricLabel: json['metricLabel'] as String?,
      imageDataUrl: json['imageDataUrl'] as String?,
      createdAt: createdAt,
      reactionCounts: Map.unmodifiable(counts),
      myReaction: json['myReaction'] as String?,
      comments: rawComments
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialFeedComment.fromJson)
          .toList(growable: false),
    );
  }

  final String id;
  final String authorId;
  final String authorName;
  final String? authorAvatarDataUrl;
  final String authorBannerPreset;
  final int authorLevel;
  final String kind;
  final String title;
  final String body;
  final String? habitName;
  final String? metricLabel;
  final String? imageDataUrl;
  final String createdAt;
  final Map<String, int> reactionCounts;
  final String? myReaction;
  final List<ApiSocialFeedComment> comments;
}

@immutable
class ApiSocialNudge {
  const ApiSocialNudge({
    required this.id,
    required this.senderId,
    required this.senderName,
    this.senderAvatarDataUrl,
    required this.recipientId,
    required this.recipientName,
    this.challengeId,
    required this.message,
    required this.createdAt,
  });

  factory ApiSocialNudge.fromJson(Map<String, dynamic> json) {
    final id = json['id'];
    final senderId = json['senderId'];
    final senderName = json['senderName'];
    final recipientId = json['recipientId'];
    final recipientName = json['recipientName'];
    final message = json['message'];
    final createdAt = json['createdAt'];
    if (id is! String ||
        senderId is! String ||
        senderName is! String ||
        recipientId is! String ||
        recipientName is! String ||
        message is! String ||
        createdAt is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialNudge(
      id: id,
      senderId: senderId,
      senderName: senderName,
      senderAvatarDataUrl: json['senderAvatarDataUrl'] as String?,
      recipientId: recipientId,
      recipientName: recipientName,
      challengeId: json['challengeId'] as String?,
      message: message,
      createdAt: createdAt,
    );
  }

  final String id;
  final String senderId;
  final String senderName;
  final String? senderAvatarDataUrl;
  final String recipientId;
  final String recipientName;
  final String? challengeId;
  final String message;
  final String createdAt;
}

@immutable
class ApiSocialOverview {
  const ApiSocialOverview({
    required this.profile,
    required this.friends,
    required this.incomingRequests,
    required this.outgoingRequests,
    required this.leaderboard,
    required this.challenges,
    required this.feed,
    required this.nudges,
    required this.sharedHabitIds,
  });

  factory ApiSocialOverview.fromJson(Map<String, dynamic> json) {
    final profile = json['profile'];
    final friends = json['friends'];
    final incomingRequests = json['incomingRequests'];
    final outgoingRequests = json['outgoingRequests'];
    final leaderboard = json['leaderboard'];
    final challenges = json['challenges'];
    final feed = json['feed'];
    final nudges = json['nudges'];
    final sharedHabitIds = json['sharedHabitIds'];
    if (profile is! Map<String, dynamic> ||
        friends is! List ||
        incomingRequests is! List ||
        outgoingRequests is! List ||
        leaderboard is! List ||
        challenges is! List ||
        feed is! List ||
        nudges is! List ||
        sharedHabitIds is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return ApiSocialOverview(
      profile: ApiSocialProfileCard.fromJson(profile),
      friends: friends
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialProfileCard.fromJson)
          .toList(growable: false),
      incomingRequests: incomingRequests
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialFriendRequest.fromJson)
          .toList(growable: false),
      outgoingRequests: outgoingRequests
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialFriendRequest.fromJson)
          .toList(growable: false),
      leaderboard: leaderboard
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialLeaderboardEntry.fromJson)
          .toList(growable: false),
      challenges: challenges
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialChallenge.fromJson)
          .toList(growable: false),
      feed: feed
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialFeedPost.fromJson)
          .toList(growable: false),
      nudges: nudges
          .whereType<Map<String, dynamic>>()
          .map(ApiSocialNudge.fromJson)
          .toList(growable: false),
      sharedHabitIds: sharedHabitIds.whereType<String>().toList(
        growable: false,
      ),
    );
  }

  final ApiSocialProfileCard profile;
  final List<ApiSocialProfileCard> friends;
  final List<ApiSocialFriendRequest> incomingRequests;
  final List<ApiSocialFriendRequest> outgoingRequests;
  final List<ApiSocialLeaderboardEntry> leaderboard;
  final List<ApiSocialChallenge> challenges;
  final List<ApiSocialFeedPost> feed;
  final List<ApiSocialNudge> nudges;
  final List<String> sharedHabitIds;
}

const List<({String id, String label})> supportedTimeZones = [
  (id: 'America/Mexico_City', label: 'Ciudad de México (UTC-6)'),
  (id: 'America/Monterrey', label: 'Monterrey (UTC-6)'),
  (id: 'America/Cancun', label: 'Cancún (UTC-5)'),
  (id: 'America/Tijuana', label: 'Tijuana (UTC-8 / -7)'),
  (id: 'America/Bogota', label: 'Bogotá / Lima (UTC-5)'),
  (id: 'America/Argentina/Buenos_Aires', label: 'Buenos Aires (UTC-3)'),
  (id: 'America/New_York', label: 'Nueva York (UTC-5 / -4)'),
  (id: 'America/Los_Angeles', label: 'Los Ángeles (UTC-8 / -7)'),
  (id: 'Europe/Madrid', label: 'Madrid (UTC+1 / +2)'),
  (id: 'UTC', label: 'UTC'),
];

DateTime _nthWeekdayUtc(int year, int month, int weekday, int nth) {
  final first = DateTime.utc(year, month, 1);
  final delta = (weekday - first.weekday + 7) % 7;
  return DateTime.utc(year, month, 1 + delta + (nth - 1) * 7);
}

DateTime _lastWeekdayUtc(int year, int month, int weekday) {
  final nextMonth = month == 12
      ? DateTime.utc(year + 1, 1, 1)
      : DateTime.utc(year, month + 1, 1);
  final last = nextMonth.subtract(const Duration(days: 1));
  final delta = (last.weekday - weekday + 7) % 7;
  return last.subtract(Duration(days: delta));
}

bool _inUsDst(DateTime utc, int standardOffsetHours) {
  final startLocal = _nthWeekdayUtc(utc.year, 3, DateTime.sunday, 2)
      .add(Duration(hours: 2 - standardOffsetHours));
  final endLocal = _nthWeekdayUtc(utc.year, 11, DateTime.sunday, 1)
      .add(Duration(hours: 2 - (standardOffsetHours + 1)));
  return !utc.isBefore(startLocal) && utc.isBefore(endLocal);
}

bool _inEuDst(DateTime utc) {
  final start = _lastWeekdayUtc(utc.year, 3, DateTime.sunday)
      .add(const Duration(hours: 1));
  final end = _lastWeekdayUtc(utc.year, 10, DateTime.sunday)
      .add(const Duration(hours: 1));
  return !utc.isBefore(start) && utc.isBefore(end);
}

String businessDateForZone(DateTime instant, String timeZone) {
  final utc = instant.toUtc();
  final DateTime zoned;
  switch (timeZone) {
    case 'UTC':
    case 'Etc/UTC':
      zoned = utc;
    case 'America/Mexico_City':
    case 'America/Monterrey':
      zoned = utc.subtract(const Duration(hours: 6));
    case 'America/Cancun':
    case 'America/Bogota':
    case 'America/Lima':
      zoned = utc.subtract(const Duration(hours: 5));
    case 'America/Argentina/Buenos_Aires':
    case 'America/Sao_Paulo':
      zoned = utc.subtract(const Duration(hours: 3));
    case 'America/New_York':
      zoned = utc.add(Duration(hours: _inUsDst(utc, -5) ? -4 : -5));
    case 'America/Chicago':
      zoned = utc.add(Duration(hours: _inUsDst(utc, -6) ? -5 : -6));
    case 'America/Denver':
      zoned = utc.add(Duration(hours: _inUsDst(utc, -7) ? -6 : -7));
    case 'America/Tijuana':
    case 'America/Los_Angeles':
      zoned = utc.add(Duration(hours: _inUsDst(utc, -8) ? -7 : -8));
    case 'Europe/Madrid':
      zoned = utc.add(Duration(hours: _inEuDst(utc) ? 2 : 1));
    default:
      zoned = utc.toLocal();
  }
  final y = zoned.year.toString().padLeft(4, '0');
  final m = zoned.month.toString().padLeft(2, '0');
  final d = zoned.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

String addBusinessDays(String businessDate, int deltaDays) {
  final parts = businessDate.split('-').map(int.parse).toList(growable: false);
  final moved = DateTime.utc(parts[0], parts[1], parts[2]).add(Duration(days: deltaDays));
  final y = moved.year.toString().padLeft(4, '0');
  final m = moved.month.toString().padLeft(2, '0');
  final d = moved.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

String formatUtcTimestamp(DateTime instant) {
  final utc = instant.toUtc();
  final y = utc.year.toString().padLeft(4, '0');
  final mo = utc.month.toString().padLeft(2, '0');
  final d = utc.day.toString().padLeft(2, '0');
  final h = utc.hour.toString().padLeft(2, '0');
  final mi = utc.minute.toString().padLeft(2, '0');
  final s = utc.second.toString().padLeft(2, '0');
  final ms = utc.millisecond.toString().padLeft(3, '0');
  return '$y-$mo-${d}T$h:$mi:$s.${ms}Z';
}

class MobileApiClient {
  MobileApiClient({
    required this.config,
    required this.session,
    MobileHttpTransport? transport,
  }) : _transport = transport ?? createDefaultHttpTransport();

  final MobileApiConfig config;
  final MobileSession session;
  final MobileHttpTransport _transport;

  bool get available => config.valid && session.supported;

  void close() => _transport.close();

  Future<MobileHttpResponse> _sendOnce({
    required String method,
    required Uri uri,
    required String token,
    Map<String, Object?>? body,
    String? idempotencyKey,
    String? ifMatch,
    Duration timeout = const Duration(seconds: 8),
  }) async {
    final headers = <String, String>{
      'Accept': 'application/json',
      'Authorization': 'Bearer $token',
      if (body != null) 'Content-Type': 'application/json',
      'Idempotency-Key': ?idempotencyKey,
      'If-Match': ?ifMatch,
    };
    try {
      return await _transport.send(
        method: method,
        uri: uri,
        headers: headers,
        body: body == null ? null : jsonEncode(body),
        timeout: timeout,
      );
    } on TimeoutException {
      throw const MobileApiException(kind: 'timeout');
    } on Exception catch (error) {
      if (error is MobileApiException) rethrow;
      throw const MobileApiException(kind: 'network');
    }
  }

  Future<Map<String, dynamic>> _requestJson(
    String method,
    String path, {
    Map<String, Object?>? body,
    String? idempotencyKey,
    String? ifMatch,
    Duration timeout = const Duration(seconds: 8),
  }) async {
    if (!config.valid) {
      throw const MobileApiException(kind: 'network');
    }
    var token = await session.ensureValidAccessToken();
    if (token == null || token.isEmpty) {
      throw const MobileApiException(kind: 'session', status: 401);
    }
    final uri = Uri.parse('${config.normalizedBaseUrl}/$path');
    var response = await _sendOnce(
      method: method,
      uri: uri,
      token: token,
      body: body,
      idempotencyKey: idempotencyKey,
      ifMatch: ifMatch,
      timeout: timeout,
    );

    if (response.statusCode == 401) {
      final refreshed = await session.refreshSession();
      final nextToken = refreshed ? session.currentAccessToken() : null;
      if (nextToken != null && nextToken.isNotEmpty) {
        response = await _sendOnce(
          method: method,
          uri: uri,
          token: nextToken,
          body: body,
          idempotencyKey: idempotencyKey,
          ifMatch: ifMatch,
          timeout: timeout,
        );
      }
      if (response.statusCode == 401) {
        session.handleUnauthorized();
        throw const MobileApiException(kind: 'session', status: 401);
      }
    }

    final contentType = response.headers['content-type'] ?? '';
    if (response.statusCode < 200 || response.statusCode >= 300) {
      String? code;
      if (contentType.contains('application/problem+json')) {
        try {
          final parsed = jsonDecode(response.body);
          if (parsed is Map<String, dynamic> && parsed['code'] is String) {
            code = parsed['code'] as String;
          }
        } catch (_) {}
      }
      throw MobileApiException(
        kind: 'http',
        status: response.statusCode,
        code: code,
      );
    }

    if (!contentType.contains('application/json')) {
      throw const MobileApiException(kind: 'response');
    }
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic>) {
        throw const MobileApiException(kind: 'response');
      }
      return decoded;
    } catch (error) {
      if (error is MobileApiException) rethrow;
      throw const MobileApiException(kind: 'response');
    }
  }

  Future<ApiProfile> getProfile() async {
    final json = await _requestJson('GET', 'me');
    final profile = ApiProfile.fromJson(json);
    if (profile.status != 'active') {
      throw const MobileApiException(
        kind: 'http',
        status: 403,
        code: 'PROFILE_NOT_ACTIVE',
      );
    }
    return profile;
  }

  Future<ApiProfile> provisionProfile({
    String timeZone = 'America/Mexico_City',
    String? idempotencyKey,
  }) async {
    final json = await _requestJson(
      'POST',
      'me',
      idempotencyKey: idempotencyKey ?? generateUuidV4(),
      body: {'timeZone': timeZone},
    );
    return ApiProfile.fromJson(json);
  }

  Future<List<ApiHabit>> listAllHabits() async {
    final all = <ApiHabit>[];
    String? cursor;
    for (var page = 0; page < 10; page++) {
      final query = <String, String>{
        'limit': '50',
        'cursor': ?cursor,
      };
      final qs = Uri(queryParameters: query).query;
      final json = await _requestJson('GET', 'habits?$qs');
      final items = json['items'];
      final nextCursor = json['nextCursor'];
      if (items is! List || (nextCursor != null && nextCursor is! String)) {
        throw const MobileApiException(kind: 'response');
      }
      for (final item in items) {
        if (item is! Map<String, dynamic>) {
          throw const MobileApiException(kind: 'response');
        }
        all.add(ApiHabit.fromJson(item));
      }
      if (nextCursor == null) break;
      cursor = nextCursor as String;
    }
    return all;
  }

  Future<ApiHabit> createHabit({
    required String name,
    required double targetValue,
    required String unit,
    required List<int> weekdays,
    required String timeZone,
    required String effectiveFrom,
    String? idempotencyKey,
  }) async {
    final json = await _requestJson(
      'POST',
      'habits',
      idempotencyKey: idempotencyKey ?? generateUuidV4(),
      body: {
        'name': name.trim(),
        'targetValue': targetValue,
        'unit': unit.trim(),
        'schedule': {
          'weekdays': weekdays,
          'effectiveFrom': effectiveFrom,
        },
        'timeZone': timeZone,
      },
    );
    return ApiHabit.fromJson(json);
  }

  Future<ApiHabit> patchHabit({
    required ApiHabit current,
    required String todayBusinessDate,
    String? name,
    double? targetValue,
    String? unit,
    List<int>? weekdays,
    String? status,
    String? idempotencyKey,
  }) async {
    final tomorrow = addBusinessDays(todayBusinessDate, 1);
    final minNext = addBusinessDays(current.effectiveFrom, 1);
    final effectiveFrom = tomorrow.compareTo(minNext) >= 0 ? tomorrow : minNext;
    final json = await _requestJson(
      'PATCH',
      'habits/${current.id}',
      idempotencyKey: idempotencyKey ?? generateUuidV4(),
      ifMatch: '"${current.version}"',
      body: {
        if (name != null) 'name': name.trim(),
        'targetValue': ?targetValue,
        if (unit != null) 'unit': unit.trim(),
        'schedule': {
          'weekdays': weekdays ?? current.weekdays,
          'effectiveFrom': effectiveFrom,
        },
        'status': ?status,
      },
    );
    return ApiHabit.fromJson(json);
  }

  Future<List<ApiCheckIn>> listCheckIns({
    required String habitId,
    required String from,
    required String to,
  }) async {
    final qs = Uri(
      queryParameters: {'from': from, 'to': to, 'limit': '100'},
    ).query;
    final json = await _requestJson('GET', 'habits/$habitId/check-ins?$qs');
    final items = json['items'];
    if (items is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return items
        .map((item) {
          if (item is! Map<String, dynamic>) {
            throw const MobileApiException(kind: 'response');
          }
          return ApiCheckIn.fromJson(item);
        })
        .toList(growable: false);
  }

  Future<ApiCheckIn> recordCheckIn({
    required ApiHabit habit,
    required double value,
    ApiCheckIn? existingToday,
    String? targetBusinessDate,
    DateTime? nowUtc,
    String? idempotencyKey,
    String? clientEventId,
    String correctionReason = 'Actualización desde app móvil',
  }) async {
    final now = (nowUtc ?? DateTime.now()).toUtc();
    final today = businessDateForZone(now, habit.timeZone);
    final businessDate = targetBusinessDate ?? today;
    final safeInstant = _occurredAtForBusinessDate(
      nowUtc: now,
      timeZone: habit.timeZone,
      todayBusinessDate: today,
      targetBusinessDate: businessDate,
    );
    final expectedVersion = existingToday?.version ?? 0;
    final json = await _requestJson(
      'POST',
      'habits/${habit.id}/check-ins',
      idempotencyKey: idempotencyKey ?? generateUuidV4(),
      body: {
        'clientEventId': clientEventId ?? generateUuidV4(),
        'businessDate': businessDate,
        'occurredAt': formatUtcTimestamp(safeInstant),
        'timeZone': habit.timeZone,
        'value': value,
        'expectedVersion': expectedVersion,
        if (expectedVersion > 0) 'correctionReason': correctionReason,
      },
    );
    return ApiCheckIn.fromJson(json);
  }

  static DateTime _occurredAtForBusinessDate({
    required DateTime nowUtc,
    required String timeZone,
    required String todayBusinessDate,
    required String targetBusinessDate,
  }) {
    if (targetBusinessDate == todayBusinessDate) {
      final minusTwoSeconds = nowUtc.subtract(const Duration(seconds: 2));
      if (businessDateForZone(minusTwoSeconds, timeZone) == todayBusinessDate) {
        return minusTwoSeconds;
      }
      final minus250Ms = nowUtc.subtract(const Duration(milliseconds: 250));
      if (businessDateForZone(minus250Ms, timeZone) == todayBusinessDate) {
        return minus250Ms;
      }
      return nowUtc;
    }

    if (targetBusinessDate.compareTo(todayBusinessDate) < 0) {
      final parts = targetBusinessDate.split('-');
      if (parts.length == 3) {
        final y = int.tryParse(parts[0]);
        final m = int.tryParse(parts[1]);
        final d = int.tryParse(parts[2]);
        if (y != null && m != null && d != null) {
          for (final hour in const [18, 12, 6, 15, 9, 21, 3, 23, 1]) {
            final candidate = DateTime.utc(y, m, d, hour);
            if (!candidate.isAfter(nowUtc) &&
                businessDateForZone(candidate, timeZone) == targetBusinessDate) {
              return candidate;
            }
          }
        }
      }
    }
    return nowUtc;
  }

  Future<ApiHabitMetrics> getHabitMetrics({
    required String habitId,
    required String from,
    required String to,
  }) async {
    final qs = Uri(queryParameters: {'from': from, 'to': to}).query;
    final json = await _requestJson('GET', 'habits/$habitId/metrics?$qs');
    return ApiHabitMetrics.fromJson(json);
  }

  Future<ApiDashboardProgress> getDashboardProgress({
    required String from,
    required String to,
  }) async {
    final qs = Uri(queryParameters: {'from': from, 'to': to}).query;
    final json = await _requestJson('GET', 'me/dashboard/progress?$qs');
    return ApiDashboardProgress.fromJson(json);
  }

  Future<List<ApiTrendPoint>> getTrends({
    required String from,
    required String to,
    required String bucket,
  }) async {
    final qs = Uri(
      queryParameters: {'from': from, 'to': to, 'bucket': bucket},
    ).query;
    final json = await _requestJson('GET', 'me/dashboard/trends?$qs');
    final points = json['points'];
    if (points is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return points
        .map((point) {
          if (point is! Map<String, dynamic>) {
            throw const MobileApiException(kind: 'response');
          }
          return ApiTrendPoint.fromJson(point);
        })
        .toList(growable: false);
  }

  Future<ApiAssistantConsent> getAssistantConsent() async {
    final json = await _requestJson('GET', 'me/assistant-consent');
    return ApiAssistantConsent.fromJson(json);
  }

  Future<ApiAssistantConsent> setAssistantConsent({
    required bool granted,
    String? idempotencyKey,
  }) async {
    final json = await _requestJson(
      'POST',
      'me/assistant-consent',
      idempotencyKey: idempotencyKey ?? generateUuidV4(),
      body: {'granted': granted},
    );
    return ApiAssistantConsent.fromJson(json);
  }

  Future<ApiAssistantReply> sendAssistantMessage({
    required List<ApiAssistantTurn> messages,
    bool includeHabitContext = true,
  }) async {
    final json = await _requestJson(
      'POST',
      'assistant/messages',
      timeout: const Duration(seconds: 18),
      body: {
        'messages': messages.map((m) => m.toJson()).toList(growable: false),
        'includeHabitContext': includeHabitContext,
      },
    );
    return ApiAssistantReply.fromJson(json);
  }

  Future<ApiSocialOverview> getSocialOverview() async {
    final json = await _requestJson('GET', 'social/overview');
    return ApiSocialOverview.fromJson(json);
  }

  Future<ApiSocialProfileCard> updateSocialProfile({
    String? displayName,
    String? bio,
    String? occupation,
    String? institution,
    String? emailLookup,
    String? avatarDataUrl,
    bool clearAvatar = false,
    String? bannerPreset,
    List<ApiSocialBadge>? showcaseBadges,
    List<ApiSocialBadge>? unlockedBadges,
    int? level,
    int? xp,
    int? achievementsCount,
    int? bestStreak,
  }) async {
    final serializedBadges = showcaseBadges
        ?.map((b) => b.toJson())
        .toList(growable: false);
    final serializedUnlocked = unlockedBadges
        ?.map((b) => b.toJson())
        .toList(growable: false);
    final body = <String, Object?>{
      'displayName': ?displayName,
      'bio': ?bio,
      'occupation': ?occupation,
      'institution': ?institution,
      'emailLookup': ?emailLookup,
      if (clearAvatar)
        'avatarDataUrl': null
      else
        'avatarDataUrl': ?avatarDataUrl,
      'bannerPreset': ?bannerPreset,
      'showcaseBadges': ?serializedBadges,
      'unlockedBadges': ?serializedUnlocked,
      'level': ?level,
      'xp': ?xp,
      'achievementsCount': ?achievementsCount,
      'bestStreak': ?bestStreak,
    };
    final json = await _requestJson('PUT', 'social/profile', body: body);
    return ApiSocialProfileCard.fromJson(json);
  }

  Future<List<ApiSocialProfileCard>> searchSocialUsers(String query) async {
    final trimmed = query.trim();
    if (trimmed.length < 2) return const [];
    final qs = Uri(queryParameters: {'q': trimmed}).query;
    final json = await _requestJson('GET', 'social/users/search?$qs');
    final items = json['items'];
    if (items is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return items
        .whereType<Map<String, dynamic>>()
        .map(ApiSocialProfileCard.fromJson)
        .toList(growable: false);
  }

  Future<ApiSocialProfileCard> getSocialUserProfile(String userId) async {
    final json = await _requestJson(
      'GET',
      'social/users/${Uri.encodeComponent(userId)}/profile',
    );
    return ApiSocialProfileCard.fromJson(json);
  }

  Future<({String id, String status, String? targetId})> sendFriendRequest({
    String? targetId,
    String? friendCode,
    String? query,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/friends/requests',
      body: {
        if (targetId != null && targetId.trim().isNotEmpty)
          'targetId': targetId.trim(),
        if (friendCode != null && friendCode.trim().isNotEmpty)
          'friendCode': friendCode.trim().toUpperCase(),
        if (query != null && query.trim().isNotEmpty) 'query': query.trim(),
      },
    );
    final id = json['id'];
    final status = json['status'];
    if (id is! String || status is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return (
      id: id,
      status: status,
      targetId: json['targetId'] as String?,
    );
  }

  Future<({String id, String status})> respondFriendRequest({
    required String requestId,
    required String action,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/friends/requests/${Uri.encodeComponent(requestId)}/respond',
      body: {'action': action},
    );
    final id = json['id'];
    final status = json['status'];
    if (id is! String || status is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return (id: id, status: status);
  }

  Future<bool> removeFriend(String friendId) async {
    final json = await _requestJson(
      'DELETE',
      'social/friends/${Uri.encodeComponent(friendId)}',
    );
    return json['ok'] == true;
  }

  Future<List<String>> getHabitSharing() async {
    final json = await _requestJson('GET', 'social/habits/sharing');
    final ids = json['sharedHabitIds'];
    if (ids is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return ids.whereType<String>().toList(growable: false);
  }

  Future<List<String>> setHabitSharing({
    required String habitId,
    required bool shared,
  }) async {
    final json = await _requestJson(
      'PUT',
      'social/habits/${Uri.encodeComponent(habitId)}/share',
      body: {'shared': shared},
    );
    final ids = json['sharedHabitIds'];
    if (ids is! List) {
      throw const MobileApiException(kind: 'response');
    }
    return ids.whereType<String>().toList(growable: false);
  }

  Future<ApiSocialChallenge> createSocialChallenge({
    required String title,
    String description = '',
    required String habitName,
    required double targetValue,
    required String unit,
    required int durationDays,
    required List<String> inviteeIds,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/challenges',
      body: {
        'title': title.trim(),
        'description': description.trim(),
        'habitName': habitName.trim(),
        'targetValue': targetValue,
        'unit': unit.trim(),
        'durationDays': durationDays,
        'inviteeIds': inviteeIds,
      },
    );
    return ApiSocialChallenge.fromJson(json);
  }

  Future<({String challengeId, String status})> respondSocialChallenge({
    required String challengeId,
    required String action,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/challenges/${Uri.encodeComponent(challengeId)}/respond',
      body: {'action': action},
    );
    final id = json['challengeId'];
    final status = json['status'];
    if (id is! String || status is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return (challengeId: id, status: status);
  }

  Future<ApiSocialChallenge> recordSocialChallengeProgress({
    required String challengeId,
    required double value,
    String? businessDate,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/challenges/${Uri.encodeComponent(challengeId)}/progress',
      body: {
        'value': value,
        if (businessDate != null && businessDate.trim().isNotEmpty)
          'businessDate': businessDate.trim(),
      },
    );
    return ApiSocialChallenge.fromJson(json);
  }

  Future<ApiSocialFeedPost> publishSocialFeedPost({
    String kind = 'checkin',
    required String title,
    String body = '',
    String? habitName,
    String? metricLabel,
    String? imageDataUrl,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/feed',
      body: {
        'kind': kind,
        'title': title.trim(),
        'body': body.trim(),
        if (habitName != null && habitName.trim().isNotEmpty)
          'habitName': habitName.trim(),
        if (metricLabel != null && metricLabel.trim().isNotEmpty)
          'metricLabel': metricLabel.trim(),
        if (imageDataUrl != null && imageDataUrl.trim().isNotEmpty)
          'imageDataUrl': imageDataUrl.trim(),
      },
    );
    return ApiSocialFeedPost.fromJson(json);
  }

  Future<({String postId, String? emoji})> toggleSocialReaction({
    required String postId,
    required String emoji,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/feed/${Uri.encodeComponent(postId)}/reactions',
      body: {'emoji': emoji},
    );
    final id = json['postId'];
    if (id is! String) {
      throw const MobileApiException(kind: 'response');
    }
    return (postId: id, emoji: json['emoji'] as String?);
  }

  Future<ApiSocialFeedComment> addSocialComment({
    required String postId,
    required String body,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/feed/${Uri.encodeComponent(postId)}/comments',
      body: {'body': body.trim()},
    );
    return ApiSocialFeedComment.fromJson(json);
  }

  Future<ApiSocialNudge> sendSocialNudge({
    required String recipientId,
    String? challengeId,
    String? message,
  }) async {
    final json = await _requestJson(
      'POST',
      'social/nudges',
      body: {
        'recipientId': recipientId,
        if (challengeId != null && challengeId.isNotEmpty)
          'challengeId': challengeId,
        if (message != null && message.trim().isNotEmpty)
          'message': message.trim(),
      },
    );
    return ApiSocialNudge.fromJson(json);
  }
}
