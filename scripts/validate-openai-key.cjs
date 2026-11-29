#!/usr/bin/env node

/**
 * Validate OpenAI API Key
 * Verifica que la clave de OpenAI esté configurada correctamente
 * Usage: node scripts/validate-openai-key.cjs
 */

const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env');

console.log('🔑 Validando configuración de OpenAI API Key...\n');

// 1. Verificar que .env existe
if (!fs.existsSync(envPath)) {
  console.error('❌ Archivo .env no encontrado');
  console.error(`   Ruta esperada: ${envPath}`);
  console.error('   Acción: Copia .env.example a .env y añade tu API Key');
  process.exit(1);
}

// 2. Leer .env
const envContent = fs.readFileSync(envPath, 'utf-8');
const lines = envContent.split('\n');
let apiKey = null;

for (const line of lines) {
  if (line.startsWith('OPENAI_API_KEY=')) {
    apiKey = line.replace('OPENAI_API_KEY=', '').trim();
    break;
  }
}

if (!apiKey) {
  console.error('❌ OPENAI_API_KEY no está configurada en .env');
  process.exit(1);
}

if (apiKey.startsWith('sk-proj-')) {
  console.log('✅ API Key detectada (formato válido)');
  console.log(`   Primeros caracteres: ${apiKey.substring(0, 20)}...`);
} else {
  console.error('❌ Formato de API Key inválido');
  console.error('   Debe comenzar con: sk-proj-');
  process.exit(1);
}

// 3. Verificar que .gitignore protege .env
const gitignorePath = path.join(__dirname, '..', '.gitignore');
if (fs.existsSync(gitignorePath)) {
  const gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');
  if (gitignoreContent.includes('.env')) {
    console.log('✅ .env está protegido en .gitignore');
  } else {
    console.warn('⚠️  .env no está en .gitignore (riesgo de seguridad)');
  }
}

console.log('\n✅ Configuración válida. Lista para usar Codex + Claude híbrido.\n');

// 4. Próximos pasos
console.log('📝 Próximos pasos:');
console.log('   1. npm run build        → Compila la aplicación');
console.log('   2. npm run check        → Valida compatibilidad');
console.log('   3. npm start            → Inicia servidor local');
console.log('   4. Abre http://localhost:4173\n');

process.exit(0);
