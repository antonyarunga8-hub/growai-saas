import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'api.dart';
import 'brand.dart';
import 'screens/auth.dart';
import 'screens/shell.dart';
import 'session.dart';
import 'widgets.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final session = Session(ApiClient(store: SecureTokenStore()));
  // A release build must be given its server, and must not send sign-ins in the clear.
  if (kReleaseMode && !apiUrl.startsWith('https://')) {
    runApp(const MaterialApp(home: Scaffold(body: Center(child: Padding(padding: EdgeInsets.all(24), child: Text('This build has no secure server address. Rebuild it with --dart-define=API_URL=https://your-domain.'))))));
    return;
  }
  runApp(GrowAIApp(session: session));
  session.start();
}

class GrowAIApp extends StatelessWidget {
  const GrowAIApp({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) => SessionScope(
        session: session,
        child: ListenableBuilder(
          listenable: session,
          builder: (context, _) => MaterialApp(
            // A new navigator per identity, so no screen of the previous account or workspace survives.
            key: ValueKey('${session.state} ${session.api.workspaceId}'),
            title: 'GrowAI',
            debugShowCheckedModeBanner: false,
            theme: appTheme(Brightness.light),
            darkTheme: appTheme(Brightness.dark),
            themeMode: session.theme,
            home: switch (session.state) {
              SessionState.loading => const Scaffold(body: Center(child: Column(mainAxisSize: MainAxisSize.min, children: [BrandMark(size: 56), SizedBox(height: 32), CircularProgressIndicator()]))),
              SessionState.signedOut => const SignInScreen(),
              SessionState.ready => const Shell(),
              SessionState.failed => Scaffold(
                  body: Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        const BrandMark(size: 48),
                        const SizedBox(height: 24),
                        Text(session.error, textAlign: TextAlign.center),
                        const SizedBox(height: 16),
                        FilledButton(onPressed: session.load, child: const Text('Try again')),
                        TextButton(onPressed: session.signOut, child: const Text('Sign out')),
                      ]),
                    ),
                  ),
                ),
            },
          ),
        ),
      );
}
