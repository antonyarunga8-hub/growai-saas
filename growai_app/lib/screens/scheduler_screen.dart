import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class SchedulerScreen extends StatefulWidget {
  const SchedulerScreen({super.key});

  @override
  State<SchedulerScreen> createState() => _SchedulerScreenState();
}

class _SchedulerScreenState extends State<SchedulerScreen> {
  final _contentController = TextEditingController();
  final List<Map<String, String>> _scheduled = [
    {
      'platform': 'Instagram',
      'content': '10 AI tools every creator must start using in 2026 🚀',
      'date': 'Tomorrow at 10:00 AM',
      'status': 'Scheduled',
    },
    {
      'platform': 'TikTok',
      'content': 'How I built an organic audience from 0 to 10k in 30 days',
      'date': 'Aug 5, 2026 at 4:30 PM',
      'status': 'Scheduled',
    },
  ];

  void _addPost() {
    if (_contentController.text.isEmpty) return;
    setState(() {
      _scheduled.add({
        'platform': 'Instagram',
        'content': _contentController.text,
        'date': 'Aug 6, 2026 at 12:00 PM',
        'status': 'Scheduled',
      });
      _contentController.clear();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Content Scheduler')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            TextField(
              controller: _contentController,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'Post Content',
                hintText: 'Write or paste caption here...',
              ),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _addPost,
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.cyan),
                child: const Text('Schedule Post 📅', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
            const SizedBox(height: 24),
            const Text('Upcoming Scheduled Posts', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
            const SizedBox(height: 12),
            Expanded(
              child: ListView.builder(
                itemCount: _scheduled.length,
                itemBuilder: (context, index) {
                  final post = _scheduled[index];
                  return Card(
                    margin: const EdgeInsets.only(bottom: 12),
                    child: ListTile(
                      title: Text(post['content']!, style: const TextStyle(color: AppColors.textPrimary, fontWeight: FontWeight.bold), maxLines: 2, overflow: TextOverflow.ellipsis),
                      subtitle: Text('${post['platform']} • ${post['date']}', style: const TextStyle(color: AppColors.textSecondary, fontSize: 12)),
                      trailing: Chip(
                        label: Text(post['status']!, style: const TextStyle(fontSize: 10, color: AppColors.cyan)),
                        backgroundColor: AppColors.cyan.withOpacity(0.15),
                      ),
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
