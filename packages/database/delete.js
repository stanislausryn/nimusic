const { Client } = require('pg'); 

async function run() { 
  const client = new Client({ connectionString: 'postgres://nimusic:nimusic@localhost:5432/nimusic' }); 
  await client.connect(); 
  const res = await client.query("DELETE FROM playlists WHERE id LIKE 'liked-songs-%'"); 
  console.log(`Deleted ${res.rowCount} liked songs playlists`); 
  await client.end(); 
} 
run();
