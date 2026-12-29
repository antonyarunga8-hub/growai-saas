import 'package:flutter/material.dart';

import 'package:flutter_timezone/flutter_timezone.dart';

import '../api.dart';
import '../session.dart';
import '../widgets.dart';

enum _Mode { signIn, register, forgot }

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});
  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController(), _code = TextEditingController();
  _Mode _mode = _Mode.signIn;
  bool _busy = false, _needsCode = false;
  String? _message;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    final session = SessionScope.read(context), email = _email.text.trim();
    setState(() {
      _busy = true;
      _message = null;
    });
    await attempt(context, () async {
      if (_mode == _Mode.forgot) {
        await session.api.send('POST', 'auth/forgot', body: {'email': email}, authenticated: false);
        _message = 'If that address has an account, a reset link is on its way. It works for one hour.';
        return;
      }
      if (_mode == _Mode.register) await session.api.send('POST', 'auth/register', body: {'name': _name.text.trim(), 'email': email, 'password': _password.text, ...await _zone()}, authenticated: false);
      try {
        await session.signIn(email, _password.text, code: _needsCode ? _code.text.trim() : null);
      } on ApiException catch (e) {
        if (e.code != 'mfa_required') rethrow;
        _needsCode = true;
        _message = 'Type the code from your authenticator app, or a recovery code.';
      }
    });
    if (mounted) setState(() => _busy = false);
  }

  /// The workspace starts on the phone's clock. Without an answer the server uses UTC, and it can be changed in settings.
  Future<Map<String, String>> _zone() async {
    try {
      return {'timezone': await FlutterTimezone.getLocalTimezone()};
    } on Exception {
      return const {};
    }
  }

  void _switch(_Mode mode) => setState(() {
        _mode = mode;
        _needsCode = false;
        _message = null;
      });

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), notice = _message ?? session.notice;
    final (title, action) = switch (_mode) { _Mode.signIn => ('Sign in', 'Sign in'), _Mode.register => ('Create your account', 'Create account'), _Mode.forgot => ('Reset your password', 'Send link') };
    String? needed(String? v) => (v ?? '').trim().isEmpty ? 'This is needed' : null;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Form(
                key: _form,
                child: AutofillGroup(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Text('GrowAI', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
                    const SizedBox(height: 32),
                    Text(title, style: Theme.of(context).textTheme.headlineMedium),
                    if (notice != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(notice)),
                    const SizedBox(height: 24),
                    if (_mode == _Mode.register) ...[
                      TextFormField(controller: _name, autofillHints: const [AutofillHints.name], decoration: const InputDecoration(labelText: 'Name'), validator: needed),
                      const SizedBox(height: 16),
                    ],
                    TextFormField(controller: _email, keyboardType: TextInputType.emailAddress, autocorrect: false, autofillHints: const [AutofillHints.email], decoration: const InputDecoration(labelText: 'Email'), validator: needed),
                    const SizedBox(height: 16),
                    if (_mode != _Mode.forgot) ...[
                      TextFormField(
                        controller: _password,
                        obscureText: true,
                        autofillHints: [_mode == _Mode.register ? AutofillHints.newPassword : AutofillHints.password],
                        decoration: InputDecoration(labelText: 'Password', helperText: _mode == _Mode.register ? 'At least 10 characters' : null),
                        validator: (v) => _mode == _Mode.register && (v ?? '').length < 10 ? 'Use at least 10 characters' : needed(v),
                        onFieldSubmitted: (_) => _submit(),
                      ),
                      const SizedBox(height: 16),
                    ],
                    if (_needsCode) ...[
                      TextFormField(controller: _code, autofocus: true, autocorrect: false, autofillHints: const [AutofillHints.oneTimeCode], decoration: const InputDecoration(labelText: 'Code'), validator: needed, onFieldSubmitted: (_) => _submit()),
                      const SizedBox(height: 16),
                    ],
                    BusyButton(label: action, busy: _busy, onPressed: _submit),
                    const SizedBox(height: 16),
                    if (_mode != _Mode.signIn) TextButton(onPressed: () => _switch(_Mode.signIn), child: const Text('I already have an account')),
                    if (_mode == _Mode.signIn) ...[
                      TextButton(onPressed: () => _switch(_Mode.register), child: const Text('Create account')),
                      TextButton(onPressed: () => _switch(_Mode.forgot), child: const Text('Forgot password')),
                    ],
                    if (_mode == _Mode.register) Wrap(alignment: WrapAlignment.center, children: [TextButton(onPressed: () => openWeb(context, '/terms'), child: const Text('Terms')), TextButton(onPressed: () => openWeb(context, '/privacy'), child: const Text('Privacy notice'))]),
                  ]),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
