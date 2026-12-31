import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/timezone.dart' as tz;

import 'api.dart';

/// Reminders this phone shows by itself for posts to publish by hand and tasks that are due.
/// Off until the person turns them on. The text never contains a post, a name or a task title,
/// because a lock screen can be read by anyone.
class Reminders {
  Reminders._();
  static final _plugin = FlutterLocalNotificationsPlugin();
  static bool _started = false;

  /// The screen a tapped reminder asks for.
  static final tapped = ValueNotifier<String?>(null);

  static Future<bool> enabled() async => (await SharedPreferences.getInstance()).getBool('reminders') ?? false;

  static Future<void> _start() async {
    if (_started) return;
    _started = true;
    await _plugin.initialize(
      const InitializationSettings(android: AndroidInitializationSettings('ic_stat_growai'), iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false)),
      onDidReceiveNotificationResponse: (r) => tapped.value = r.payload,
    );
    final launch = await _plugin.getNotificationAppLaunchDetails();
    if (launch?.didNotificationLaunchApp ?? false) tapped.value = launch?.notificationResponse?.payload;
  }

  /// Asks the phone for permission and reports what the person decided.
  static Future<bool> turnOn(ApiClient api) async {
    await _start();
    final allowed = defaultTargetPlatform == TargetPlatform.iOS
        ? await _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, sound: true)
        : await _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission();
    if (allowed != true) return false;
    await (await SharedPreferences.getInstance()).setBool('reminders', true);
    await sync(api);
    return true;
  }

  static Future<void> turnOff() async {
    final prefs = await SharedPreferences.getInstance();
    if (!(prefs.getBool('reminders') ?? false)) return;
    await prefs.setBool('reminders', false);
    await _start();
    await _plugin.cancelAll();
  }

  /// What to remind about, soonest first. iOS keeps at most 64 pending notifications.
  static List<(DateTime, String, String, String)> plan(List<Json> posts, List<Json> tasks, DateTime now) {
    final all = <(DateTime, String, String, String)>[
      for (final p in posts)
        if (p['mode'] == 'reminder') (DateTime.parse(p['scheduledAt'] as String), 'A post is ready to publish', 'Open GrowAI to copy the text and post it.', '/dashboard/calendar?post=${p['id']}'),
      for (final t in tasks)
        if (t['dueAt'] != null) (_morning(DateTime.parse(t['dueAt'] as String)), 'A task is due today', 'Open GrowAI to see it.', '/dashboard/crm/creator?view=follow-ups'),
    ]..sort((a, b) => a.$1.compareTo(b.$1));
    return all.where((r) => r.$1.isAfter(now)).take(50).toList();
  }

  /// Due dates have no time, so they count as nine in the morning on the phone.
  static DateTime _morning(DateTime due) {
    final d = due.toUtc();
    return DateTime(d.year, d.month, d.day, 9);
  }

  /// Replaces everything pending with what the server says now. Called when the app opens or returns.
  static Future<void> sync(ApiClient api) async {
    if (!await enabled()) return;
    await _start();
    final List<Json> posts, tasks;
    try {
      posts = ((await api.get('posts?status=scheduled') as Json)['items'] as List).cast<Json>();
      tasks = ((await api.get('r/tasks?status=open&limit=100') as Json)['items'] as List).cast<Json>();
    } on ApiException {
      return; // Offline or no longer allowed: keep what was planned before.
    }
    await _plugin.cancelAll();
    const details = NotificationDetails(android: AndroidNotificationDetails('due', 'Due posts and tasks', channelDescription: 'Posts to publish by hand and tasks that are due'), iOS: DarwinNotificationDetails());
    var id = 0;
    for (final (at, title, body, href) in plan(posts, tasks, DateTime.now())) {
      await _plugin.zonedSchedule(id++, title, body, tz.TZDateTime.from(at, tz.UTC), details, androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle, payload: href);
    }
  }
}
