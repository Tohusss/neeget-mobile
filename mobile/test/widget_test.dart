import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:neeget_mobile/main.dart';

void main() {
  testWidgets('login screen switches between sign in and sign up', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: AuthPage()));

    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.byType(TextField), findsNWidgets(2));

    await tester.tap(find.text('New to Neeget? Create account'));
    await tester.pump();

    expect(find.text('Create your account'), findsOneWidget);
    expect(find.text('Welcome back'), findsNothing);
  });

  testWidgets('password field hides its text', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: AuthPage()));

    final password = tester.widget<TextField>(find.byType(TextField).last);
    expect(password.obscureText, isTrue);
  });
}
