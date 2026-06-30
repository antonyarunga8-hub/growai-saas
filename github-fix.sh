#!/bin/bash
# Fixes incomplete GitHub push — force-adds all root project files

set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  GrowAI — GitHub Fix"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

echo "📋 Current files in directory:"
ls -la
echo ""

echo "📋 Current git status:"
git status
echo ""

echo "🔧 Force-adding all project files..."

# Force add every file that should be in the repo (bypass any cached gitignore state)
git add -f package.json 2>/dev/null && echo "  ✅ package.json" || echo "  ⚠️  package.json not found"
git add -f package-lock.json 2>/dev/null && echo "  ✅ package-lock.json" || true
git add -f next.config.mjs 2>/dev/null && echo "  ✅ next.config.mjs" || echo "  ⚠️  next.config.mjs not found"
git add -f tailwind.config.ts 2>/dev/null && echo "  ✅ tailwind.config.ts" || echo "  ⚠️  tailwind.config.ts not found"
git add -f postcss.config.mjs 2>/dev/null && echo "  ✅ postcss.config.mjs" || echo "  ⚠️  postcss.config.mjs not found"
git add -f tsconfig.json 2>/dev/null && echo "  ✅ tsconfig.json" || echo "  ⚠️  tsconfig.json not found"
git add -f .gitignore 2>/dev/null && echo "  ✅ .gitignore" || true
git add -f .npmrc 2>/dev/null && echo "  ✅ .npmrc" || echo "  ⚠️  .npmrc not found"
git add -f next-env.d.ts 2>/dev/null && echo "  ✅ next-env.d.ts" || true
git add -f vercel.json 2>/dev/null && echo "  ✅ vercel.json" || true
git add -f README.md 2>/dev/null && echo "  ✅ README.md" || echo "  ⚠️  README.md not found"
git add -f prisma/ 2>/dev/null && echo "  ✅ prisma/" || echo "  ⚠️  prisma/ not found"
git add -f src/ 2>/dev/null && echo "  ✅ src/" || true

echo ""
echo "📋 Git status after force-add:"
git status
echo ""

# Only commit if there's something to commit
if git diff --cached --quiet; then
  echo "ℹ️  Nothing new to commit — all files already tracked."
else
  echo "📦 Committing missing files..."
  git commit -m "fix: add missing root config files and prisma schema"
  echo ""
  echo "🚀 Pushing to GitHub..."
  git push origin main
  echo ""
  echo "✅ Done! Check github.com/antonyarunga8-hub/growai-saas"
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
