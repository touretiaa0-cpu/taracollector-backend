// backend/server.js

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const axios = require('axios'); // npm install axios

const app = express();
app.use(cors());
app.use(express.json());

// 🔁 Variable globale pour stocker les tables autorisées
let allowedTables = [];
const API_BASE_URL = 'https://apps.asnae.net/api';

console.log('🚀 Démarrage du serveur API...');

// 🔧 Fonction pour charger les tables depuis l'API
async function loadAllowedTables() {
  try {
    console.log('➡️ Chargement des tables depuis l’API...');
    const response = await axios.get(`${API_BASE_URL}/taracollector_mysql_proxy.php?action=tables`);
    
    if (Array.isArray(response.data)) {
      allowedTables = response.data;
      console.log(`✅ ${allowedTables.length} tables chargées :`, allowedTables);
    } else {
      console.error('❌ Réponse invalide : attente d’un tableau');
      console.error('Réponse reçue :', response.data);
      throw new Error('Réponse API invalide');
    }
  } catch (err) {
    console.error('❌ Échec du chargement des tables :', err.message);
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Data:', err.response.data);
    }
    // Optionnel : utiliser une liste de secours
    // allowedTables = ['FallbackTable'];
    throw err;
  }
}

// 🔁 Charger les tables au démarrage
loadAllowedTables()
  .then(() => {
    console.log('✅ Serveur prêt à écouter');
  })
  .catch(err => {
    console.error('❌ Le serveur ne peut pas démarrer sans les tables');
    process.exit(1); // Arrête le serveur si l’API est inaccessible
  });

// 🔹 Route : Lister toutes les tables (cache depuis le chargement initial)
app.get('/api/tables', (req, res) => {
  res.json(allowedTables);
});

// 🔹 Route : Générer un formulaire
app.get('/api/form/:table', async (req, res) => {
  const { table } = req.params;

  console.log('🔍 Table demandée :', table);
  console.log('📋 Tables autorisées :', allowedTables.map(t => `'${t}'`).join(', '));
  console.log('✅ Existe ? :', allowedTables.some(t => t.toLowerCase() === table.toLowerCase()));

  // 🔒 Vérification insensible à la casse
  const tableExists = allowedTables.some(t => t.toLowerCase().trim() === table.toLowerCase().trim());

  if (!tableExists) {
    console.warn(`⚠️ Accès refusé à la table : ${table}`);
    return res.status(403).json({ error: 'Accès refusé à cette table' });
  }

  try {
     const url = `${API_BASE_URL}/taracollector_describe.php?table=${encodeURIComponent(table)}`;
    console.log('🔧 URL appelée :', url);

    const response = await axios.get(url);
    console.log('✅ Réponse brute reçue :', response.data); // 👈 Voir ce qui arrive
    
    const columns = response.data;

    if (!Array.isArray(columns)) {
      return res.status(500).json({ error: 'Structure de table invalide' });
    }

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
          maxLength: col.Type.includes('char') ? parseInt(col.Type.match(/\d+/)?.[0]) : null,
          options: col.options || null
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