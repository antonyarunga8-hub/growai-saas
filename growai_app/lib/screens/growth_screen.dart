import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class GrowthScreen extends StatefulWidget {
  const GrowthScreen({super.key});

  @override
  State<GrowthScreen> createState() => _GrowthScreenState();
}

class _GrowthScreenState extends State<GrowthScreen> {
  final _nicheController = TextEditingController();
  bool _isLoading = false;
  bool _hasStrategy = false;

  void _generateStrategy() async {
    if (_nicheController.text.isEmpty) return;
    setState(() => _isLoading = true);
    await Future.delayed(const Duration(seconds: 2));
    setState(() {
      _isLoading = false;
      _hasStrategy = true;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('AI Growth Strategy')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            TextField(
              controller: _nicheController,
              decoration: const InputDecoration(
                labelText: 'Creator Niche',
                hintText: 'e.g. SaaS, Fitness, Photography...',
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              height: 48,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _generateStrategy,
                style: ElevatedButton.styleFrom(backgroundColor: AppColors.rose),
                child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.white)
                    : const Text('Generate Strategy 📈', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
              ),
            ),
            const SizedBox(height: 24),
            if (_hasStrategy) ...[
              const Text('Growth Milestones', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
              const SizedBox(height: 12),
              const _MilestoneCard(target: 'First 1,000 Organic Followers', timeline: '30 Days', action: 'Post 2 Reels daily + engage with 20 niche accounts.'),
              const _MilestoneCard(target: '5,000 Engaged Audience', timeline: '60 Days', action: 'Launch lead magnet in Bio Page link.'),
              const SizedBox(height: 20),
              const Text('Weekly Content Mix', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.cardBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  children: const [
                    _MixRow(label: 'Educational Short Videos', percent: '50%'),
                    _MixRow(label: 'Behind The Scenes', percent: '30%'),
                    _MixRow(label: 'Monetization & CTA', percent: '20%'),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _MilestoneCard extends StatelessWidget {
  final String target;
  final String timeline;
  final String action;

  const _MilestoneCard({required this.target, required this.timeline, required this.action});

  @override
  Widget build(BuildContext context) {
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
              Text(target, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
              Chip(label: Text(timeline, style: const TextStyle(fontSize: 10, color: AppColors.rose)), backgroundColor: AppColors.rose.withOpacity(0.15)),
            ],
          ),
          const SizedBox(height: 6),
          Text(action, style: const TextStyle(color: AppColors.textSecondary, fontSize: 13)),
        ],
      ),
    );
  }
}

class _MixRow extends StatelessWidget {
  final String label;
  final String percent;

  const _MixRow({required this.label, required this.percent});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppColors.textPrimary)),
          Text(percent, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.rose)),
        ],
      ),
    );
  }
}
