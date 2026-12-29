import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../reminders.dart';
import '../session.dart';
import '../widgets.dart';
import 'insight.dart';
import 'shell.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final api = SessionScope.of(context).api;
    return LoadedPage(
      title: 'Notifications',
      path: 'notifications',
      children: (context, data, reload) {
        final o = data as Json, items = (o['items'] as List).cast<Json>();
        Future<void> read([String? id]) async {
          if (await attempt(context, () => api.post('notifications', {if (id != null) 'ids': [id]})) != null) await reload();
        }

        return [
          for (final a in (o['announcements'] as List).cast<Json>()) Panel(title: a['title'] as String, children: [Text(a['body'] as String)]),
          if ((o['unread'] as int) > 0) Align(alignment: Alignment.centerRight, child: TextButton(onPressed: read, child: const Text('Mark all as read'))),
          if (items.isEmpty) const EmptyNote('Nothing yet', body: 'Leads, approvals, publishing results and reminders arrive here.'),
          for (final n in items)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(n['readAt'] == null ? Icons.circle : Icons.circle_outlined, size: 12, semanticLabel: n['readAt'] == null ? 'Unread' : 'Read'),
              title: Text(n['title'] as String),
              subtitle: Text([n['body'], ago(n['createdAt'] as String)].whereType<String>().join('\n')),
              onTap: () async {
                if (n['readAt'] == null) await read(n['id'] as String);
                if (n['href'] != null && context.mounted) await openHref(context, n['href'] as String);
              },
            ),
        ];
      },
    );
  }
}

class SupportScreen extends StatelessWidget {
  const SupportScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final api = SessionScope.of(context).api;
    return LoadedPage(
      title: 'Support',
      path: 'support',
      children: (context, data, reload) {
        final items = ((data as Json)['items'] as List).cast<Json>();
        return [
          FilledButton(
            onPressed: () async {
              final subject = await askText(context, 'What is it about?', action: 'Next', lines: 1);
              if (subject == null || subject.isEmpty || !context.mounted) return;
              final message = await askText(context, 'Tell us what happened', action: 'Send', lines: 5);
              if (message == null || message.isEmpty || !context.mounted) return;
              if (await attempt(context, () => api.post('support', {'subject': subject, 'message': message}), done: 'Sent') != null) await reload();
            },
            child: const Text('Ask for help'),
          ),
          const SizedBox(height: 16),
          if (items.isEmpty) const EmptyNote('No requests yet'),
          for (final t in items)
            Panel(title: t['subject'] as String, trailing: StatusTag(t['status'] as String), children: [
              for (final m in (t['messages'] as List).cast<Json>()) Padding(padding: const EdgeInsets.only(bottom: 8), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(m['body'] as String), Muted('${m['fromStaff'] == true ? 'GrowAI' : 'You'}, ${ago(m['createdAt'] as String)}')])),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton(
                  onPressed: () async {
                    final message = await askText(context, 'Reply', action: 'Send');
                    if (message == null || message.isEmpty || !context.mounted) return;
                    if (await attempt(context, () => api.post('support', {'ticketId': t['id'], 'message': message})) != null) await reload();
                  },
                  child: const Text('Reply'),
                ),
              ),
            ]),
        ];
      },
    );
  }
}

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), user = session.user, api = session.api, workspaces = (session.me['workspaces'] as List).cast<Json>();
    Widget web(String label, String path) => ListTile(contentPadding: EdgeInsets.zero, title: Text(label), trailing: const Icon(Icons.open_in_new, size: 18), onTap: () => openWeb(context, path));
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Panel(title: 'You', children: [
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(user['name'] as String? ?? 'Add your name'),
            subtitle: Text(user['email'] as String? ?? ''),
            trailing: const Icon(Icons.edit_outlined, size: 18),
            onTap: () async {
              final name = await askText(context, 'Your name', lines: 1);
              if (name == null || name.isEmpty || !context.mounted) return;
              await attempt(context, () async {
                await api.send('PATCH', 'me', body: {'name': name});
                await session.refresh();
              });
            },
          ),
          Choice(label: 'Appearance', value: session.theme.name, options: const {'system': 'Same as the phone', 'light': 'Light', 'dark': 'Dark'}, onChanged: (v) => session.setTheme(ThemeMode.values.byName(v))),
        ]),
        Panel(title: 'Workspace', children: [
          Choice(label: 'Open workspace', value: session.workspace['id'] as String, options: {for (final w in workspaces) w['id'] as String: '${w['name']} (${humanize(w['role'] as String)})'}, onChanged: (id) { if (id != session.workspace['id']) session.openWorkspace(id); }),
          const SizedBox(height: 8),
          Text('Plan: ${humanize(session.me['plan'] as String)}'),
          if (session.can('manage')) ListTile(contentPadding: EdgeInsets.zero, title: const Text('Brand and goals'), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, const WorkspaceScreen())),
          if (session.can('manage')) ListTile(contentPadding: EdgeInsets.zero, title: const Text('Activity log'), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, const ActivityLogScreen())),
          if (session.can('read')) ListTile(contentPadding: EdgeInsets.zero, title: const Text('Team'), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, const TeamScreen())),
        ]),
        Panel(title: 'Security', children: [ListTile(contentPadding: EdgeInsets.zero, title: const Text('Two-step sign-in'), subtitle: Text(user['mfa'] == true ? 'On' : 'Off'), trailing: const Icon(Icons.chevron_right), onTap: () async { await open(context, const SecurityScreen()); if (context.mounted) await attempt(context, session.refresh); })]),
        if (session.can('read')) const _ReminderSwitch(),
        Panel(title: 'Email notifications', children: [
          for (final c in (session.me['notificationCategories'] as List).cast<Json>())
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(humanize(c['key'] as String)),
              // These tell you about a takeover, so the server always sends them.
              subtitle: c['key'] == 'security' ? const Text('Always on') : null,
              value: c['key'] == 'security' || ((((user['notificationPreferences'] as Json?)?[c['key']] as Json?)?['email'] as bool?) ?? c['emailDefault'] == true),
              onChanged: c['key'] == 'security' ? null : (v) => attempt(context, () async {
                final all = (user['notificationPreferences'] as Json?) ?? const <String, dynamic>{};
                await api.send('PATCH', 'me', body: {'notificationPreferences': {...all, '${c['key']}': {...?(all[c['key']] as Json?), 'email': v}}});
                await session.refresh();
              }),
            ),
        ]),
        Panel(title: 'On the web', children: [web('Change your password', '/dashboard/settings/profile'), if (session.can('manage')) web('Webhooks', '/dashboard/settings/webhooks'), web('Download your data', '/dashboard/settings/privacy'), web('Privacy notice', '/privacy'), web('Terms', '/terms')]),
        OutlinedButton(onPressed: session.signOut, child: const Text('Sign out')),
        TextButton(
          onPressed: () async {
            if (!await confirm(context, 'Delete your account?', 'Workspaces you own, with everything in them, are deleted for everyone. This cannot be undone.', 'Continue') || !context.mounted) return;
            final email = await askText(context, 'Type your account email to confirm', action: 'Delete account', lines: 1);
            if (email == null || email.isEmpty || !context.mounted) return;
            final password = user['hasPassword'] == true ? await askText(context, 'Type your password', action: 'Delete account', lines: 1, secret: true) : null;
            if ((password == null && user['hasPassword'] == true) || !context.mounted) return;
            if (await attempt(context, () => api.send('DELETE', 'me', body: {'confirmEmail': email, if (password != null) 'password': password})) != null) await session.signOut();
          },
          child: Text('Delete account', style: TextStyle(color: Theme.of(context).colorScheme.error)),
        ),
      ]),
    );
  }
}

/// Reminders the phone shows by itself. Asking for permission happens here, not at first launch.
class _ReminderSwitch extends StatefulWidget {
  const _ReminderSwitch();
  @override
  State<_ReminderSwitch> createState() => _ReminderSwitchState();
}

class _ReminderSwitchState extends State<_ReminderSwitch> {
  bool _on = false;
  @override
  void initState() {
    super.initState();
    Reminders.enabled().then((v) {
      if (mounted) setState(() => _on = v);
    });
  }

  Future<void> _change(bool on) async {
    var now = false;
    if (on) {
      now = await Reminders.turnOn(SessionScope.read(context).api);
      if (!now && mounted) say(context, 'Allow notifications for GrowAI in your phone\'s settings first.');
    } else {
      await Reminders.turnOff();
    }
    if (mounted) setState(() => _on = now);
  }

  @override
  Widget build(BuildContext context) => Panel(title: 'On this phone', children: [
        SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Remind me on this phone'), subtitle: const Text('For posts you publish by hand and tasks that are due. Updated each time you open the app.'), value: _on, onChanged: _change),
      ]);
}

class WorkspaceScreen extends StatefulWidget {
  const WorkspaceScreen({super.key});
  @override
  State<WorkspaceScreen> createState() => _WorkspaceScreenState();
}

class _WorkspaceScreenState extends State<WorkspaceScreen> {
  static const _fields = {'name': 'Name', 'niche': 'Niche', 'audience': 'Audience', 'goals': 'Goals', 'brandVoice': 'Brand voice'};
  final Map<String, TextEditingController> _text = {};
  Set<String> _platforms = {};
  int _weekly = 3;
  bool _approval = false, _busy = false;
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_text.isNotEmpty) return;
    final w = SessionScope.read(context).workspace;
    for (final n in _fields.keys) {
      _text[n] = TextEditingController(text: w[n] as String?);
    }
    _platforms = (w['platforms'] as List).cast<String>().toSet();
    _weekly = w['weeklyPosts'] as int;
    _approval = w['requireApproval'] == true;
  }

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    final session = SessionScope.read(context);
    final ok = await attempt(context, () async {
      await session.api.send('PATCH', 'workspaces/current', body: {for (final e in _text.entries) e.key: e.value.text.trim(), 'platforms': _platforms.toList(), 'weeklyPosts': _weekly, 'requireApproval': _approval});
      await session.refresh();
    }, done: 'Saved');
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok != null) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Brand and goals')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          const Muted('The studio and marketing director use this in every suggestion.'),
          const SizedBox(height: 16),
          for (final e in _fields.entries) Padding(padding: const EdgeInsets.only(bottom: 16), child: TextField(controller: _text[e.key], minLines: const ['name', 'niche'].contains(e.key) ? 1 : 3, maxLines: const ['name', 'niche'].contains(e.key) ? 1 : null, decoration: InputDecoration(labelText: e.value, alignLabelWithHint: true))),
          Text('Where you publish', style: Theme.of(context).textTheme.titleSmall),
          Wrap(spacing: 8, children: [for (final p in (SessionScope.of(context).schema['platforms'] as List).cast<String>()) FilterChip(label: Text(p), selected: _platforms.contains(p), onSelected: (on) => setState(() => on ? _platforms.add(p) : _platforms.remove(p)))]),
          const SizedBox(height: 16),
          Row(children: [
            Expanded(child: Text('$_weekly posts a week')),
            IconButton(tooltip: 'Fewer', icon: const Icon(Icons.remove), onPressed: _weekly > 1 ? () => setState(() => _weekly--) : null),
            IconButton(tooltip: 'More', icon: const Icon(Icons.add), onPressed: _weekly < 100 ? () => setState(() => _weekly++) : null),
          ]),
          SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Approve posts before they are scheduled'), value: _approval, onChanged: (v) => setState(() => _approval = v)),
          const SizedBox(height: 16),
          BusyButton(label: 'Save', busy: _busy, onPressed: _save),
        ]),
      );
}

class TeamScreen extends StatelessWidget {
  const TeamScreen({super.key});
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Team',
        path: 'members',
        children: (context, data, _) {
          final o = data as Json, invites = (o['invitations'] as List).cast<Json>();
          return [
            for (final m in (o['members'] as List).cast<Json>()) ListTile(contentPadding: EdgeInsets.zero, title: Text(m['name'] as String), subtitle: Text(m['email'] as String), trailing: Text(humanize(m['role'] as String))),
            if (invites.isNotEmpty) Panel(title: 'Invited', children: [for (final i in invites) Text('${i['email']}, ${humanize(i['role'] as String)}')]),
            if (SessionScope.of(context).can('manage')) OutlinedButton(onPressed: () => openWeb(context, '/dashboard/settings/team'), child: const Text('Manage the team on the web')),
          ];
        },
      );
}
