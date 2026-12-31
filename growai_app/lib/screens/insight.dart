import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../session.dart';
import '../widgets.dart';
import 'records.dart';

class CrmOverviewScreen extends StatelessWidget {
  const CrmOverviewScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final currency = SessionScope.of(context).currency;
    return LoadedPage(
      title: 'CRM overview',
      path: 'crm/overview',
      help: 'crm',
      children: (context, data, _) {
        final o = data as Json, contacts = o['contacts'] as Json, closed = o['last90Days'] as Json, tasks = o['tasks'] as Json;
        Widget row(String label, String value) => Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Row(children: [Expanded(child: Text(label)), Text(value)]));
        return [
          StatRow([('Contacts', number(contacts['total'] as num)), ('Won in 90 days', money(closed['wonCents'] as num, currency)), ('Follow-ups overdue', number(tasks['overdue'] as num)), ('Quiet leads', number(contacts['needFollowUp'] as num))]),
          Panel(title: 'Contacts by stage', children: [for (final s in (contacts['byStage'] as List).cast<Json>()) row(humanize(s['stage'] as String), number(s['count'] as num))]),
          for (final p in (o['pipelines'] as List).cast<Json>())
            Panel(title: '${humanize(p['pipeline'] as String)} pipeline', children: [for (final s in (p['stages'] as List).cast<Json>()) row('${humanize(s['stage'] as String)} (${s['count']})', money(s['valueCents'] as num, currency))]),
          if ((o['topCustomers'] as List).isNotEmpty) Panel(title: 'Top customers', children: [for (final c in (o['topCustomers'] as List).cast<Json>()) ListTile(contentPadding: EdgeInsets.zero, title: Text(c['name'] as String), subtitle: Text('${c['orders']} orders'), trailing: Text(money(c['cents'] as num, currency)), onTap: () => open(context, RecordScreen(resource: 'contacts', id: c['id'] as String)))]),
          const Muted('Counted from your contacts, deals, orders and tasks.'),
        ];
      },
    );
  }
}

class ObjectivesScreen extends StatelessWidget {
  const ObjectivesScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Objectives')), body: const RecordList(resource: 'objectives'));
}

class ActivityLogScreen extends StatelessWidget {
  const ActivityLogScreen({super.key});
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Activity log',
        path: 'activity?limit=50',
        children: (context, data, _) {
          final items = ((data as Json)['items'] as List).cast<Json>();
          return [
            if (items.isEmpty) const EmptyNote('Nothing recorded yet'),
            for (final i in items) ListTile(contentPadding: EdgeInsets.zero, title: Text(humanize((i['action'] as String).replaceAll('.', ' '))), subtitle: Text('${i['by']}, ${ago(i['createdAt'] as String)}')),
          ];
        },
      );
}

/// Two-step sign-in. The key is typed or opened in an authenticator app on this same phone, so no QR code is needed.
class SecurityScreen extends StatefulWidget {
  const SecurityScreen({super.key});
  @override
  State<SecurityScreen> createState() => _SecurityScreenState();
}

class _SecurityScreenState extends State<SecurityScreen> {
  final _password = TextEditingController(), _code = TextEditingController();
  Json? _setup;
  List<String>? _codes;
  bool _busy = false;
  @override
  void dispose() {
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _send(Json body, Future<void> Function() reload) async {
    setState(() => _busy = true);
    final session = SessionScope.read(context);
    final result = await attempt(context, () => session.api.post('me/mfa', body));
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (result is! Map) return;
      _password.clear();
      _code.clear();
      _setup = body['action'] == 'start' ? result.cast<String, dynamic>() : null;
      _codes = (result['recoveryCodes'] as List?)?.cast<String>();
    });
    if (result != null) await reload();
  }

  @override
  Widget build(BuildContext context) {
    final hasPassword = SessionScope.of(context).user['hasPassword'] != false;
    return LoadedPage(
      title: 'Security',
      path: 'me/mfa',
      help: 'security',
      children: (context, data, reload) {
        final on = (data as Json)['enabled'] == true, setup = _setup, codes = _codes;
        final password = TextField(controller: _password, obscureText: true, autofillHints: const [AutofillHints.password], decoration: const InputDecoration(labelText: 'Your password'));
        final code = TextField(controller: _code, autocorrect: false, autofillHints: const [AutofillHints.oneTimeCode], decoration: const InputDecoration(labelText: 'Code from the app'));
        const gap = SizedBox(height: 16);
        return [
          if (codes != null)
            Panel(title: 'Save these recovery codes', children: [
              const Text('Each works once if you lose your phone. They are not shown again.'),
              const SizedBox(height: 8),
              SelectableText(codes.join('\n')),
              TextButton(onPressed: () => copyText(context, codes.join('\n')), child: const Text('Copy')),
            ]),
          Panel(title: 'Two-step sign-in', trailing: StatusTag(on ? 'active' : 'off'), children: [
            if (!hasPassword) const Text('You sign in with Google, so Google\'s own two-step verification protects this account.'),
            if (hasPassword) ...[
              const Text('After your password, you type a code from an authenticator app.'),
              gap,
              if (on) ...[Muted('${data['recoveryCodesLeft']} recovery codes left'), gap, password, gap, code, gap, BusyButton(label: 'Turn off', busy: _busy, onPressed: () => _send({'action': 'disable', 'password': _password.text, 'code': _code.text.trim()}, reload))],
              if (!on && setup == null) ...[password, gap, BusyButton(label: 'Set up', busy: _busy, onPressed: () => _send({'action': 'start', 'password': _password.text}, reload))],
              if (!on && setup != null) ...[
                const Text('Add this key to your authenticator app:'),
                SelectableText(setup['secret'] as String, style: Theme.of(context).textTheme.titleMedium),
                TextButton(onPressed: () => copyText(context, setup['secret'] as String), child: const Text('Copy the key')),
                gap,
                code,
                gap,
                BusyButton(label: 'Turn on', busy: _busy, onPressed: () => _send({'action': 'confirm', 'code': _code.text.trim()}, reload)),
              ],
            ],
          ]),
        ];
      },
    );
  }
}
