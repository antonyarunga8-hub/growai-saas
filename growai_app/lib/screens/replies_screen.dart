import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_theme.dart';

class RepliesScreen extends StatefulWidget {
  const RepliesScreen({super.key});

  @override
  State<RepliesScreen> createState() => _RepliesScreenState();
}

class _RepliesScreenState extends State<RepliesScreen> {
  String _selectedScenario = 'New Follower';
  bool _isLoading = false;
  List<Map<String, String>> _replies = [];

  final _scenarios = [
    'New Follower',
    'Positive Comment',
    'Question',
    'Collaboration Request',
    'Product Inquiry',
    'Thank You',
  ];

  void _generateReplies() async {
    setState(() => _isLoading = true);
    await Future.delayed(const Duration(seconds: 2));
    setState(() {
      _isLoading = false;
      _replies = [
        {'emoji': '👋', 'tone': 'Friendly', 'reply': 'Hey! Thanks so much for following! Excited to share insights with you.'},
        {'emoji': '🎯', 'tone': 'Professional', 'reply': 'Welcome to the community! Check out our bio link for free tools and guides.'},
        {'emoji': '🔥', 'tone': 'Enthusiastic', 'reply': 'Awesome to have you here! Let me know if you have any questions about growth.'},
      ];
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('AI Reply Templates')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            const Text('Scenario', style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.textSecondary)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: _scenarios.map((s) => ChoiceChip(
                label: Text(s),
                selected: _selectedScenario == s,
                onSelected: (val) => setState(() => _selectedScenario = s),
                selectedColor: AppColors.pink,
              )).toList(),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _generateReplies,
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.pink),
                child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('Generate Reply Templates 💬', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
            const SizedBox(height: 20),
            Expanded(
              child: ListView.builder(
                itemCount: _replies.length,
                itemBuilder: (context, index) {
                  final item = _replies[index];
                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.cardBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              children: [
                                Text(item['emoji']!, style: const TextStyle(fontSize: 18)),
                                const SizedBox(width: 8),
                                Text(item['tone']!, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.pink)),
                              ],
                            ),
                            IconButton(
                              icon: const Icon(Icons.copy, size: 18, color: AppColors.primaryLight),
                              onPressed: () {
                                Clipboard.setData(ClipboardData(text: item['reply']!));
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Copied reply to clipboard!')),
                                );
                              },
                            ),
                          ],
                        ),
                        Text(item['reply']!, style: const TextStyle(color: AppColors.textPrimary)),
                      ],
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
