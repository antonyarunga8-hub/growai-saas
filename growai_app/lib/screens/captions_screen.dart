import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_theme.dart';

class CaptionsScreen extends StatefulWidget {
  const CaptionsScreen({super.key});

  @override
  State<CaptionsScreen> createState() => _CaptionsScreenState();
}

class _CaptionsScreenState extends State<CaptionsScreen> {
  final _nicheController = TextEditingController();
  String _selectedTone = 'Inspirational';
  String _selectedPlatform = 'Instagram';
  bool _isLoading = false;
  Map<String, dynamic>? _result;

  final _tones = ['Inspirational', 'Funny', 'Bold', 'Casual', 'Professional', 'Storytelling'];
  final _platforms = ['Instagram', 'TikTok', 'Facebook', 'LinkedIn', 'Twitter/X'];

  void _generateCaption() async {
    if (_nicheController.text.isEmpty) return;
    setState(() => _isLoading = true);
    await Future.delayed(const Duration(seconds: 2)); // Simulate API call
    setState(() {
      _isLoading = false;
      _result = {
        'hook': '🔥 Stop doing this one thing if you want to grow in ${_nicheController.text}!',
        'caption': 'Consistency is key. Here are 3 steps to double your impact:\n1. Post valuable insights daily.\n2. Engage with your niche community.\n3. Monetize your top performing links.',
        'hashtags': '#GrowthAI #${_nicheController.text.replaceAll(' ', '')} #CreatorEconomy #SocialGrowth',
      };
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Caption Generator')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            TextField(
              controller: _nicheController,
              decoration: const InputDecoration(
                labelText: 'Your Niche',
                hintText: 'e.g. Fitness, Finance, Tech...',
              ),
            ),
            const SizedBox(height: 16),
            const Text('Platform', style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.textSecondary)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: _platforms.map((p) => ChoiceChip(
                label: Text(p),
                selected: _selectedPlatform == p,
                onSelected: (val) => setState(() => _selectedPlatform = p),
                selectedColor: AppColors.primary,
              )).toList(),
            ),
            const SizedBox(height: 16),
            const Text('Tone', style: TextStyle(fontWeight: FontWeight.bold, color: AppColors.textSecondary)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: _tones.map((t) => ChoiceChip(
                label: Text(t),
                selected: _selectedTone == t,
                onSelected: (val) => setState(() => _selectedTone = t),
                selectedColor: AppColors.primary,
              )).toList(),
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _generateCaption,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('Generate Caption ✨', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
            if (_result != null) ...[
              const SizedBox(height: 24),
              _ResultCard(title: '🪝 Hook', content: _result!['hook']),
              const SizedBox(height: 12),
              _ResultCard(title: '📝 Caption', content: _result!['caption']),
              const SizedBox(height: 12),
              _ResultCard(title: '#️⃣ Hashtags', content: _result!['hashtags']),
            ],
          ],
        ),
      ),
    );
  }
}

class _ResultCard extends StatelessWidget {
  final String title;
  final String content;

  const _ResultCard({required this.title, required this.content});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.cardBg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.textSecondary)),
              IconButton(
                icon: const Icon(Icons.copy, size: 18, color: AppColors.primaryLight),
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: content));
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Copied to clipboard!')),
                  );
                },
              ),
            ],
          ),
          Text(content, style: const TextStyle(color: AppColors.textPrimary, fontSize: 14)),
        ],
      ),
    );
  }
}
