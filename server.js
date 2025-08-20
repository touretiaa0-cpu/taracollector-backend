// backend/server.js

const express = require('express');
const cors = require('cors');
require('dotenv').config();

// ✅ Utilise axios pour éviter les problèmes de ESM
const axios = require('axios'); // npm install axios

const app = express();
app.use(cors());
app.use(express.json());

console.log('🚀 Démarrage du serveur API...');

// 🔹 Route : Lister toutes les tables
console.log('➡️ Route /api/tables chargée');
app.get('/api/tables', async (req, res) => {
  try {
    const response = await axios.get('https://apps.asnae.net/api/taracollector_mysql_proxy.php?action=tables');
    res.json(response.data);
  } catch (err) {
    console.error('❌ /api/tables:', err.message);
    res.status(500).json({ error: 'Échec du chargement des tables' });
  }
});

// 🔹 Route : Générer un formulaire
console.log('➡️ Route /api/form/:table chargée');
app.get('/api/form/:table', async (req, res) => {
  const { table } = req.params;

  const allowedTables = [
    'Promoteur', 'Projet', 'PointFocal', 'ProjetLocalisation',
    'ProjetBeneficiaire', 'FinancementGlobal', 'StructurePartenaire',
    'Standard', 'TypeBeneficiaire', 'ZoneGeographique',
    'ProjetActiviteTechnique', 'ProjetActiviteSociale',
    'ProjetActiviteEnvironnementaleAgricole', 'ProjetStandard', 'PointFocalProjet'
  ];

  if (!allowedTables.includes(table)) {
    return res.status(403).json({ error: 'Accès refusé à cette table' });
  }

  try {
    // ✅ URL corrigée : pas d'espace
    const response = await axios.get(`https://apps.asnae.net/api/taracollector_describe.php?table=${table}`);
    const columns = response.data;

    const fields = columns
      .filter(col => !col.Key || !col.Key.includes('PRI'))
      .map(col => {
        let type = 'text';
        const name = col.Field;

        if (col.Type.includes('int') || col.Type.includes('decimal')) {
          type = 'number';
        } else if (col.Type === 'date') {
          type = 'date';
        } else if (col.Type.includes('datetime')) {
          type = 'datetime-local';
        } else if (name.includes('email') || col.Type.includes('email')) {
          type = 'email';
        } else if (name.includes('site_web') || col.Type.includes('url')) {
          type = 'url';
        }

        const label = name
          .replace(/_/g, ' ')
          .replace(/\b\w/g, l => l.toUpperCase())
          .replace('Id', 'ID')
          .replace('Url', 'URL');

        return {
          name: col.Field,
          label,
          type,
          required: col.Null === 'NO',
          maxLength: col.Type.includes('char') ? parseInt(col.Type.match(/\d+/)?.[0]) : null
        };
      });

    res.json({ table, fields });

  } catch (err) {
    console.error('❌ /api/form:', err.message);
    res.status(500).json({ error: 'Impossible de générer le formulaire' });
  }
});

// 🔹 Démarrage du serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Serveur API démarré sur http://localhost:${PORT}`);
});