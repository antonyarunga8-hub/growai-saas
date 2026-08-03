import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class BioScreen extends StatefulWidget {
  const BioScreen({super.key});

  @override
  State<BioScreen> createState() => _BioScreenState();
}

class _BioScreenState extends State<BioScreen> {
  final _usernameController = TextEditingController(text: 'antonyarunga');
  final _nameController = TextEditingController(text: 'Antony Arunga');
  final _bioController = TextEditingController(text: 'Helping content creators grow organic audiences and monetize traffic.');

  final List<Map<String, String>> _links = [
    {'title': 'Join My Creator Community', 'url': 'https://community.growai.app', 'emoji': '👥'},
    {'title': 'Download Free Creator Playbook', 'url': 'https://playbook.growai.app', 'emoji': '📚'},
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Bio Page Editor'),
        actions: [
          IconButton(
            icon: const Icon(Icons.check, color: AppColors.emerald),
            onPressed: () {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Bio page saved successfully!')),
              );
            },
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            TextField(
              controller: _usernameController,
              decoration: const InputDecoration(
                labelText: 'Username',
                prefixText: 'growai.app/u/',
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _nameController,
              decoration: const InputDecoration(labelText: 'Display Name'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _bioController,
              maxLines: 2,
              decoration: const InputDecoration(labelText: 'Bio Summary'),
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Monetization Links', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                IconButton(
                  icon: const Icon(Icons.add_circle, color: AppColors.emerald),
                  onPressed: () {
                    setState(() {
                      _links.add({'title': 'New Product Link', 'url': 'https://...', 'emoji': '🔗'});
                    });
                  },
                ),
              ],
            ),
            const SizedBox(height: 8),
            ..._links.map((link) => Container(
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.cardBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  Text(link['emoji']!, style: const TextStyle(fontSize: 18)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAlignment.start,
                      children: [
                        Text(link['title']!, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
                        Text(link['url']!, style: const TextStyle(color: AppColors.textSecondary, fontSize: 12)),
                      ],
                    ),
                  ),
                ],
              ),
            )),
          ],
        ),
      ),
    );
  }
}
