import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'format.dart';
import 'screens/tours.dart';
import 'session.dart';

const violet = Color(0xFF6D28D9);

ThemeData appTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final soft = dark ? const Color(0xFF4C1D95) : const Color(0xFFEDE9FE), onSoft = dark ? const Color(0xFFEDE9FE) : const Color(0xFF4C1D95);
  // The same violets as the web app. A scheme made from the seed alone comes out greyish.
  final scheme = ColorScheme.fromSeed(
    seedColor: violet, brightness: brightness, surface: dark ? const Color(0xFF17171B) : Colors.white,
    primary: dark ? const Color(0xFFA78BFA) : violet, onPrimary: dark ? const Color(0xFF1E1033) : Colors.white,
    primaryContainer: soft, onPrimaryContainer: onSoft, secondaryContainer: soft, onSecondaryContainer: onSoft,
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: dark ? const Color(0xFF0C0C0F) : const Color(0xFFF9F9FB),
    appBarTheme: AppBarTheme(backgroundColor: dark ? const Color(0xFF0C0C0F) : const Color(0xFFF9F9FB), centerTitle: false, scrolledUnderElevation: 1),
    inputDecorationTheme: InputDecorationTheme(border: OutlineInputBorder(borderRadius: BorderRadius.circular(8))),
    filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: const Color(0xFF7C3AED), foregroundColor: Colors.white, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)))),
    outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)))),
  );
}

void say(BuildContext context, String message) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(message)));

/// Runs [work] and reports failure. Returns null when it failed, and `true` when the server had nothing to say.
Future<Object?> attempt(BuildContext context, Future<dynamic> Function() work, {String? done}) async {
  try {
    final result = await work();
    if (done != null && context.mounted) say(context, done);
    return (result as Object?) ?? true;
  } on ApiException catch (e) {
    if (context.mounted) say(context, e.message);
    return null;
  }
}

Future<bool> confirm(BuildContext context, String title, String body, String action) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(title: Text(title), content: Text(body), actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(action)),
      ]),
    ) ??
    false;

/// Asked once per person on this phone, before anything they wrote is sent to the AI provider.
Future<bool> allowAi(BuildContext context) async {
  final prefs = await SharedPreferences.getInstance(), key = 'ai-${context.mounted ? SessionScope.read(context).user['id'] : ''}';
  if (prefs.getBool(key) ?? false) return true;
  if (!context.mounted) return false;
  final yes = await confirm(context, 'Send this to OpenAI?', 'AI features send what you type, your brand details and the figures or records needed for the task to OpenAI, which writes the answer. Nothing is sent until you use one. The privacy notice says more.', 'Allow');
  if (yes) await prefs.setBool(key, true);
  return yes;
}

/// Lets a person flag an AI answer that is harmful or wrong. It reaches the people who run this server.
Future<void> reportAi(BuildContext context, String what) async {
  final text = await askText(context, 'What is wrong with this answer?', action: 'Send report');
  if (text == null || text.isEmpty || !context.mounted) return;
  await attempt(context, () => SessionScope.read(context).api.post('support', {'subject': 'AI answer reported', 'message': '$what\n\n$text'}), done: 'Report sent. You can follow it under Help.');
}

Future<String?> askText(BuildContext context, String title, {String action = 'Save', int lines = 3, String? hint, bool secret = false}) {
  final controller = TextEditingController();
  return showDialog<String>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(title),
      content: TextField(controller: controller, autofocus: true, obscureText: secret, minLines: lines, maxLines: lines == 1 ? 1 : 8, decoration: InputDecoration(hintText: hint)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        FilledButton(onPressed: () => Navigator.pop(context, controller.text.trim()), child: Text(action)),
      ],
    ),
  );
}

Future<void> copyText(BuildContext context, String text) async {
  await Clipboard.setData(ClipboardData(text: text));
  if (context.mounted) say(context, 'Copied');
}

Future<void> openWeb(BuildContext context, String target) async {
  final uri = Uri.parse(target.startsWith('/') ? '$apiUrl$target' : target);
  // Server data may hold any text; only ever hand web addresses to the system.
  final ok = (uri.scheme == 'https' || uri.scheme == 'http') && await launchUrl(uri, mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) say(context, 'That link could not be opened');
}

/// Pushes [page] and reports whether it returned something, meaning the caller should reload.
Future<bool> open(BuildContext context, Widget page) async => await Navigator.push<Object?>(context, MaterialPageRoute(builder: (_) => page)) != null;

typedef DataBuilder = Widget Function(BuildContext context, dynamic data, Future<void> Function() reload);

/// Loads [path], covering waiting, failure, retry and offline use of the last answer.
class Loader extends StatefulWidget {
  const Loader({super.key, required this.path, required this.builder, this.loading, this.frame});
  final String path;
  final DataBuilder builder;

  /// Shown inline while waiting, for loaders inside a form.
  final Widget? loading;

  /// Wraps the waiting and failure states of a full page, so it keeps its title and back button.
  final Widget Function(Widget body)? frame;
  @override
  State<Loader> createState() => _LoaderState();
}

class _LoaderState extends State<Loader> {
  dynamic _data;
  ApiException? _error;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_started) {
      _started = true;
      _load();
    }
  }

  @override
  void didUpdateWidget(Loader old) {
    super.didUpdateWidget(old);
    if (old.path != widget.path) _load();
  }

  Future<void> _load() async {
    final api = SessionScope.read(context).api, path = widget.path;
    try {
      final data = await api.get(path);
      if (mounted && path == widget.path) {
        setState(() {
          _data = data;
          _error = null;
        });
      }
    } on ApiException catch (e) {
      if (mounted && path == widget.path) {
        setState(() {
          _data = api.cached(path);
          _error = e;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final frame = widget.frame ?? (Widget w) => w;
    final error = _error;
    if (_data == null) {
      if (error == null) return widget.loading ?? frame(const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator())));
      return frame(Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(error.offline ? Icons.cloud_off : Icons.error_outline, size: 32),
            const SizedBox(height: 12),
            Text(error.message, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            OutlinedButton(onPressed: _load, child: const Text('Try again')),
          ]),
        ),
      ));
    }
    final child = widget.builder(context, _data, _load);
    if (error == null || widget.loading != null) return child;
    return Column(children: [
      Material(
        color: Theme.of(context).colorScheme.tertiaryContainer,
        child: ListTile(dense: true, leading: const Icon(Icons.cloud_off, size: 18), title: Text(error.offline ? 'Offline. Showing what was loaded last.' : error.message), trailing: TextButton(onPressed: _load, child: const Text('Retry'))),
      ),
      Expanded(child: child),
    ]);
  }
}

/// A screen that loads one path into a pull-to-refresh list.
class LoadedPage extends StatelessWidget {
  const LoadedPage({super.key, required this.title, required this.path, required this.children, this.actions = const [], this.fab, this.help});
  final String title, path;
  final List<Widget> Function(BuildContext context, dynamic data, Future<void> Function() reload) children;
  final List<Widget> actions;
  final Widget Function(BuildContext context, Future<void> Function() reload)? fab;

  /// The guided tour about this screen, offered in the title bar.
  final String? help;
  @override
  Widget build(BuildContext context) => Loader(
        path: path,
        frame: (body) => Scaffold(appBar: AppBar(title: Text(title)), body: body),
        builder: (context, data, reload) => Scaffold(
          appBar: AppBar(title: Text(title), actions: [if (help != null) HelpAction(help!), ...actions]),
          floatingActionButton: fab?.call(context, reload),
          body: RefreshIndicator(onRefresh: reload, child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.fromLTRB(16, 8, 16, 96), children: children(context, data, reload))),
        ),
      );
}

class HelpAction extends StatelessWidget {
  const HelpAction(this.tour, {super.key});
  final String tour;
  @override
  Widget build(BuildContext context) => IconButton(tooltip: 'Help for this screen', icon: const Icon(Icons.help_outline), onPressed: () => open(context, TourScreen(id: tour)));
}

class Panel extends StatelessWidget {
  const Panel({super.key, this.title, required this.children, this.onTap, this.trailing});
  final String? title;
  final List<Widget> children;
  final VoidCallback? onTap;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: scheme.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12), side: BorderSide(color: scheme.outlineVariant)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (title != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Row(children: [Expanded(child: Text(title!, style: Theme.of(context).textTheme.titleMedium)), if (trailing != null) trailing!])),
              ...children,
            ]),
          ),
        ),
      ),
    );
  }
}

class Muted extends StatelessWidget {
  const Muted(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Text(text, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant));
}

class EmptyNote extends StatelessWidget {
  const EmptyNote(this.title, {super.key, this.body});
  final String title;
  final String? body;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 16),
        child: Column(children: [Text(title, style: Theme.of(context).textTheme.titleMedium, textAlign: TextAlign.center), if (body != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(body!, textAlign: TextAlign.center))]),
      );
}

class BusyButton extends StatelessWidget {
  const BusyButton({super.key, required this.label, required this.busy, required this.onPressed});
  final String label;
  final bool busy;
  final VoidCallback? onPressed;
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 48,
        child: FilledButton(onPressed: busy ? null : onPressed, child: busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : Text(label)),
      );
}

const _good = {'published', 'approved', 'won', 'active', 'paid', 'fulfilled', 'connected', 'succeeded', 'done', 'delivered', 'resolved', 'positive', 'completed'};
const _bad = {'failed', 'lost', 'error', 'expired', 'revoked', 'cancelled', 'refunded', 'rejected', 'negative'};

/// Always carries its name, so colour is never the only signal.
class StatusTag extends StatelessWidget {
  const StatusTag(this.value, {super.key});
  final String value;
  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final color = _good.contains(value)
        ? (dark ? const Color(0xFF6EE7B7) : const Color(0xFF065F46))
        : _bad.contains(value)
            ? (dark ? const Color(0xFFFCA5A5) : const Color(0xFF991B1B))
            : Theme.of(context).colorScheme.onSurfaceVariant;
    return Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3), decoration: BoxDecoration(color: color.withAlpha(30), borderRadius: BorderRadius.circular(6)), child: Text(statusName(value), style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: color)));
  }
}

class Choice extends StatelessWidget {
  const Choice({super.key, required this.label, required this.value, required this.options, required this.onChanged});
  final String label, value;
  final Map<String, String> options;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) => InputDecorator(
        decoration: InputDecoration(labelText: label, contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4)),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<String>(
            isExpanded: true,
            value: value.isEmpty && !options.containsKey('') ? null : value,
            items: [
              for (final e in options.entries) DropdownMenuItem(value: e.key, child: Text(e.value, overflow: TextOverflow.ellipsis)),
              if (value.isNotEmpty && !options.containsKey(value)) DropdownMenuItem(value: value, child: const Text('Current selection')),
            ],
            onChanged: (v) => onChanged(v ?? ''),
          ),
        ),
      );
}

class StatRow extends StatelessWidget {
  const StatRow(this.stats, {super.key});
  final List<(String, String)> stats;
  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) => Wrap(spacing: 12, children: [
          for (final (label, value) in stats)
            SizedBox(width: (box.maxWidth - 12) / 2, child: Panel(children: [Muted(label), const SizedBox(height: 4), Text(value, style: Theme.of(context).textTheme.headlineSmall)])),
        ]),
      );
}

/// A single-series trend. The figures are also given to screen readers and printed beneath it.
class TrendLine extends StatelessWidget {
  const TrendLine({super.key, required this.values, required this.label});
  final List<num> values;
  final String label;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Semantics(label: '$label, from ${number(values.first)} to ${number(values.last)}', child: SizedBox(height: 96, child: CustomPaint(painter: _Trend(values, Theme.of(context).brightness == Brightness.dark ? const Color(0xFF9887EF) : const Color(0xFF6A4CE2))))),
        const SizedBox(height: 6),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Muted(number(values.first)), Muted(number(values.last))]),
      ]);
}

class _Trend extends CustomPainter {
  const _Trend(this.values, this.color);
  final List<num> values;
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    if (values.length < 2) return;
    final low = values.reduce(math.min), high = values.reduce(math.max);
    final span = high == low ? 1 : high - low;
    Offset at(int i) => Offset(i / (values.length - 1) * (size.width - 8) + 4, size.height - 6 - (values[i] - low) / span * (size.height - 12));
    final path = Path()..moveTo(at(0).dx, at(0).dy);
    for (var i = 1; i < values.length; i++) {
      path.lineTo(at(i).dx, at(i).dy);
    }
    canvas.drawPath(path, Paint()..color = color..strokeWidth = 2..style = PaintingStyle.stroke..strokeJoin = StrokeJoin.round);
    canvas.drawCircle(at(values.length - 1), 4, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_Trend old) => old.values != values || old.color != color;
}
