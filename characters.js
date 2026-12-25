// Roster Anime Fighter (web) — 90 karakter, viral + lama.
// Nama, asal anime, dan jurus andalan dicek dari kanon masing-masing seri.
// Stat = angka balance game per rarity (bukan power level resmi — tidak ada
// skala resmi lintas anime). Foto diisi otomatis dari Kitsu (media.kitsu.app)
// oleh script fetch-images.py — field img kosong = foto belum ke-fetch.
const CHARACTERS = [
  // ---------- Dragon Ball ----------
  { id: "goku", name: "Goku", anime: "Dragon Ball", move: "Kamehameha", atk: 77, def: 66, spd: 90, hp: 276, stats: {str:88, spd:90, abi:92, iq:74, dur:85}, color: "#ff8228", img: "https://media.kitsu.app/characters/images/4119/original.jpg" },
  { id: "vegeta", name: "Vegeta", anime: "Dragon Ball", move: "Galick Gun", atk: 76, def: 65, spd: 88, hp: 274, stats: {str:87, spd:88, abi:90, iq:78, dur:84}, color: "#3b6fe0", img: "https://media.kitsu.app/characters/images/4196/original.jpg" },
  { id: "gohan", name: "Gohan", anime: "Dragon Ball", move: "Masenko", atk: 72, def: 62, spd: 82, hp: 265, stats: {str:80, spd:82, abi:84, iq:74, dur:78}, color: "#8b5cf6", img: "https://media.kitsu.app/characters/images/4231/original.jpg" },
  { id: "piccolo", name: "Piccolo", anime: "Dragon Ball", move: "Special Beam Cannon", atk: 75, def: 64, spd: 80, hp: 271, stats: {str:78, spd:80, abi:86, iq:85, dur:82}, color: "#22a355", img: "https://media.kitsu.app/characters/images/4121/original.jpg" },
  { id: "krillin", name: "Krillin", anime: "Dragon Ball", move: "Destructo Disc", atk: 62, def: 48, spd: 68, hp: 228, stats: {str:55, spd:68, abi:70, iq:65, dur:55}, color: "#f5c518", img: "https://media.kitsu.app/characters/images/4115/original.jpg" },
  { id: "frieza", name: "Frieza", anime: "Dragon Ball", move: "Death Beam", atk: 78, def: 68, spd: 88, hp: 281, stats: {str:90, spd:88, abi:93, iq:80, dur:88}, color: "#a78bfa", img: "https://media.kitsu.app/characters/images/4209/original.jpg" },
  { id: "cell", name: "Cell", anime: "Dragon Ball", move: "Solar Kamehameha", atk: 79, def: 69, spd: 87, hp: 284, stats: {str:91, spd:87, abi:94, iq:78, dur:90}, color: "#4ade80", img: "https://media.kitsu.app/characters/images/4210/original.jpg" },
  { id: "broly", name: "Broly", anime: "Dragon Ball", move: "Gigantic Roar", atk: 77, def: 73, spd: 93, hp: 294, stats: {str:98, spd:93, abi:92, iq:35, dur:96}, color: "#b4dc3c", img: "https://media.kitsu.app/characters/images/11304/original.jpg" },
  { id: "beerus", name: "Beerus", anime: "Dragon Ball", move: "Hakai", atk: 82, def: 74, spd: 98, hp: 297, stats: {str:99, spd:98, abi:99, iq:82, dur:98}, color: "#7c5cbf", img: "https://media.kitsu.app/characters/images/37889/original.jpg" },
  { id: "jiren", name: "Jiren", anime: "Dragon Ball", move: "Power Impact", atk: 81, def: 73, spd: 96, hp: 295, stats: {str:97, spd:96, abi:94, iq:78, dur:97}, color: "#9ca3af", img: "https://media.kitsu.app/characters/images/95670/original.jpg" },
  { id: "goku_black", name: "Goku Black", anime: "Dragon Ball", move: "Black Kamehameha", atk: 79, def: 70, spd: 93, hp: 286, stats: {str:93, spd:93, abi:94, iq:80, dur:91}, color: "#f472b6", img: "https://media.kitsu.app/characters/images/64903/original.jpg" },
  { id: "goku_ui", name: "Goku (Ultra Instinct)", anime: "Dragon Ball", move: "Kamehameha", atk: 81, def: 72, spd: 99, hp: 292, stats: {str:97, spd:99, abi:96, iq:80, dur:95}, color: "#e5e7eb", img: "https://static.wikia.nocookie.net/dragonball/images/b/b9/Ultra_Instinct_Goku.png" },
  { id: "goku_ssj", name: "Goku (Super Saiyan)", anime: "Dragon Ball", move: "Super Kamehameha", atk: 78, def: 67, spd: 92, hp: 279, stats: {str:90, spd:92, abi:93, iq:74, dur:87}, color: "#ffd700", img: "https://static.wikia.nocookie.net/dragonball/images/9/95/Super_Saiyan_Goku_%28Kai%29.png" },
  // ---------- Naruto ----------
  { id: "naruto", name: "Naruto", anime: "Naruto", move: "Rasengan", atk: 67, def: 63, spd: 75, hp: 268, stats: {str:72, spd:75, abi:78, iq:65, dur:80}, color: "#ffdc3c", img: "https://media.kitsu.app/characters/images/221/original.jpg" },
  { id: "sasuke", name: "Sasuke", anime: "Naruto", move: "Chidori", atk: 74, def: 57, spd: 82, hp: 252, stats: {str:74, spd:82, abi:86, iq:78, dur:70}, color: "#46408c", img: "https://media.kitsu.app/characters/images/220/original.jpg" },
  { id: "sakura", name: "Sakura", anime: "Naruto", move: "Cherry Blossom Impact", atk: 65, def: 56, spd: 62, hp: 249, stats: {str:70, spd:62, abi:72, iq:80, dur:68}, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/218/original.jpg" },
  { id: "kakashi", name: "Kakashi", anime: "Naruto", move: "Lightning Blade", atk: 76, def: 59, spd: 84, hp: 258, stats: {str:76, spd:84, abi:88, iq:90, dur:74}, color: "#64748b", img: "https://media.kitsu.app/characters/images/219/original.jpg" },
  { id: "rocklee", name: "Rock Lee", anime: "Naruto", move: "Primary Lotus", atk: 66, def: 63, spd: 88, hp: 268, stats: {str:78, spd:88, abi:60, iq:55, dur:80}, color: "#16a34a", img: "images/characters/rocklee.png" },
  { id: "gaara", name: "Gaara", anime: "Naruto", move: "Sand Coffin", atk: 75, def: 66, spd: 70, hp: 276, stats: {str:70, spd:70, abi:88, iq:75, dur:85}, color: "#d6a05a", img: "https://media.kitsu.app/characters/images/222/original.jpg" },
  { id: "jiraiya", name: "Jiraiya", anime: "Naruto", move: "Giant Rasengan", atk: 77, def: 63, spd: 80, hp: 268, stats: {str:84, spd:80, abi:90, iq:82, dur:80}, color: "#e5e7eb", img: "https://media.kitsu.app/characters/images/226/original.jpg" },
  { id: "itachi", name: "Itachi", anime: "Naruto", move: "Amaterasu", atk: 79, def: 51, spd: 88, hp: 236, stats: {str:78, spd:88, abi:92, iq:91, dur:60}, color: "#aa1e28", img: "https://media.kitsu.app/characters/images/388/original.jpg" },
  { id: "pain", name: "Pain", anime: "Naruto", move: "Almighty Push", atk: 78, def: 65, spd: 82, hp: 274, stats: {str:80, spd:82, abi:92, iq:85, dur:84}, color: "#ea580c", img: "https://media.kitsu.app/characters/images/233/original.jpg" },
  { id: "minato", name: "Minato", anime: "Naruto", move: "Flying Raijin", atk: 79, def: 61, spd: 89, hp: 262, stats: {str:76, spd:89, abi:92, iq:92, dur:76}, color: "#facc15", img: "https://media.kitsu.app/characters/images/371/original.jpg" },
  { id: "madara", name: "Madara", anime: "Naruto", move: "Perfect Susanoo", atk: 80, def: 68, spd: 88, hp: 282, stats: {str:88, spd:88, abi:94, iq:90, dur:89}, color: "#8c2828", img: "https://media.kitsu.app/characters/images/17955/original.jpg" },
  { id: "naruto_sage", name: "Naruto (Sage Mode)", anime: "Naruto", move: "Rasenshuriken", atk: 74, def: 65, spd: 82, hp: 274, stats: {str:81, spd:82, abi:88, iq:68, dur:84}, color: "#ff6e28", img: "https://static.wikia.nocookie.net/naruto/images/6/6c/Naruto_with_coat.png" },
  // ---------- One Piece ----------
  { id: "luffy", name: "Luffy", anime: "One Piece", move: "Gum-Gum Pistol", atk: 68, def: 66, spd: 78, hp: 276, stats: {str:78, spd:78, abi:80, iq:58, dur:85}, color: "#dc3232", img: "https://media.kitsu.app/characters/images/411/original.jpg" },
  { id: "zoro", name: "Zoro", anime: "One Piece", move: "Oni Giri", atk: 71, def: 67, spd: 78, hp: 278, stats: {str:84, spd:78, abi:84, iq:64, dur:86}, color: "#50c878", img: "https://media.kitsu.app/characters/images/413/original.jpg" },
  { id: "sanji", name: "Sanji", anime: "One Piece", move: "Diable Jambe", atk: 70, def: 62, spd: 85, hp: 265, stats: {str:79, spd:85, abi:80, iq:78, dur:78}, color: "#2563eb", img: "https://media.kitsu.app/characters/images/407/original.jpg" },
  { id: "nami", name: "Nami", anime: "One Piece", move: "Thunderbolt Tempo", atk: 66, def: 42, spd: 70, hp: 212, stats: {str:35, spd:70, abi:72, iq:84, dur:45}, color: "#fb923c", img: "https://media.kitsu.app/characters/images/408/original.jpg" },
  { id: "usopp", name: "Usopp", anime: "One Piece", move: "Firebird Star", atk: 64, def: 45, spd: 65, hp: 220, stats: {str:40, spd:65, abi:70, iq:80, dur:50}, color: "#92400e", img: "https://media.kitsu.app/characters/images/409/original.jpg" },
  { id: "robin", name: "Robin", anime: "One Piece", move: "Dos Fleur: Clutch", atk: 73, def: 51, spd: 70, hp: 236, stats: {str:55, spd:70, abi:84, iq:84, dur:60}, color: "#7e57c2", img: "https://media.kitsu.app/characters/images/412/original.jpg" },
  { id: "ace", name: "Ace", anime: "One Piece", move: "Fire Fist", atk: 75, def: 63, spd: 84, hp: 268, stats: {str:80, spd:84, abi:90, iq:70, dur:80}, color: "#f97316", img: "https://media.kitsu.app/characters/images/885/original.jpg" },
  { id: "law", name: "Law", anime: "One Piece", move: "Room: Amputate", atk: 78, def: 61, spd: 82, hp: 262, stats: {str:77, spd:82, abi:90, iq:88, dur:76}, color: "#facc15", img: "https://media.kitsu.app/characters/images/864/original.jpg" },
  { id: "mihawk", name: "Mihawk", anime: "One Piece", move: "Yoru Slash", atk: 76, def: 66, spd: 82, hp: 276, stats: {str:87, spd:82, abi:89, iq:80, dur:85}, color: "#3c3250", img: "https://media.kitsu.app/characters/images/853/original.jpg" },
  { id: "shanks", name: "Shanks", anime: "One Piece", move: "Divine Departure", atk: 78, def: 65, spd: 88, hp: 274, stats: {str:87, spd:88, abi:92, iq:85, dur:84}, color: "#dc2626", img: "https://media.kitsu.app/characters/images/416/original.jpg" },
  { id: "whitebeard", name: "Whitebeard", anime: "One Piece", move: "Quake Punch", atk: 78, def: 69, spd: 70, hp: 284, stats: {str:89, spd:70, abi:92, iq:85, dur:90}, color: "#f8fafc", img: "https://media.kitsu.app/characters/images/880/original.jpg" },
  { id: "kaido", name: "Kaido", anime: "One Piece", move: "Blast Breath", atk: 76, def: 70, spd: 80, hp: 286, stats: {str:91, spd:80, abi:90, iq:70, dur:91}, color: "#463ca0", img: "https://media.kitsu.app/characters/images/41329/original.jpg" },
  { id: "luffy_g2", name: "Luffy (Gear 2)", anime: "One Piece", move: "Jet Pistol", atk: 70, def: 61, spd: 86, hp: 262, stats: {str:82, spd:86, abi:84, iq:58, dur:76}, color: "#ff505a", img: "https://static.wikia.nocookie.net/onepiece/images/1/11/Gear_2_Techniques_Infobox.png" },
  { id: "luffy_g5", name: "Luffy (Gear 5)", anime: "One Piece", move: "Bajrang Gun", atk: 77, def: 70, spd: 90, hp: 286, stats: {str:91, spd:90, abi:94, iq:62, dur:91}, color: "#f5f5f5", img: "https://static.wikia.nocookie.net/onepiece/images/6/66/Gear_5_Infobox.png" },
  // ---------- Bleach ----------
  { id: "ichigo", name: "Ichigo", anime: "Bleach", move: "Getsuga Tensho", atk: 75, def: 68, spd: 88, hp: 281, stats: {str:86, spd:88, abi:90, iq:60, dur:88}, color: "#f97316", img: "https://media.kitsu.app/characters/images/5451/original.jpg" },
  { id: "rukia", name: "Rukia", anime: "Bleach", move: "Tsukishiro", atk: 69, def: 54, spd: 78, hp: 244, stats: {str:68, spd:78, abi:80, iq:75, dur:65}, color: "#60a5fa", img: "https://media.kitsu.app/characters/images/5450/original.jpg" },
  { id: "byakuya", name: "Byakuya", anime: "Bleach", move: "Senbonzakura", atk: 78, def: 63, spd: 88, hp: 268, stats: {str:82, spd:88, abi:92, iq:88, dur:80}, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/5609/original.jpg" },
  { id: "kenpachi", name: "Kenpachi", anime: "Bleach", move: "Nozarashi", atk: 74, def: 69, spd: 84, hp: 284, stats: {str:92, spd:84, abi:82, iq:45, dur:90}, color: "#111827", img: "https://media.kitsu.app/characters/images/5702/original.jpg" },
  { id: "aizen", name: "Aizen", anime: "Bleach", move: "Kurohitsugi", atk: 83, def: 69, spd: 90, hp: 284, stats: {str:88, spd:90, abi:97, iq:99, dur:90}, color: "#78350f", img: "https://media.kitsu.app/characters/images/5540/original.jpg" },
  { id: "urahara", name: "Urahara", anime: "Bleach", move: "Benihime", atk: 79, def: 62, spd: 88, hp: 265, stats: {str:80, spd:88, abi:92, iq:95, dur:78}, color: "#16a34a", img: "https://media.kitsu.app/characters/images/5693/original.jpg" },
  { id: "ulquiorra", name: "Ulquiorra", anime: "Bleach", move: "Cero Oscuras", atk: 77, def: 68, spd: 90, hp: 281, stats: {str:88, spd:90, abi:90, iq:80, dur:88}, color: "#15803d", img: "https://media.kitsu.app/characters/images/5554/original.jpg" },
  { id: "yamamoto", name: "Yamamoto", anime: "Bleach", move: "Ryujin Jakka", atk: 80, def: 70, spd: 84, hp: 287, stats: {str:89, spd:84, abi:94, iq:85, dur:92}, color: "#dc2626", img: "https://media.kitsu.app/characters/images/5699/original.jpg" },
  // ---------- Jujutsu Kaisen ----------
  { id: "gojo", name: "Gojo", anime: "Jujutsu Kaisen", move: "Hollow Purple", atk: 81, def: 66, spd: 88, hp: 276, stats: {str:82, spd:88, abi:95, iq:88, dur:85}, color: "#96c8ff", img: "https://media.kitsu.app/character/105898/image/8a8a441392fe5191c2449460e7338ce6.jpg" },
  { id: "yuji", name: "Yuji", anime: "Jujutsu Kaisen", move: "Divergent Fist", atk: 67, def: 68, spd: 80, hp: 281, stats: {str:80, spd:80, abi:70, iq:55, dur:88}, color: "#f472b6", img: "https://media.kitsu.app/character/105902/image/7fddba940feccb98fbc613fce4fe2a8e.jpg" },
  { id: "megumi", name: "Megumi", anime: "Jujutsu Kaisen", move: "Ten Shadows", atk: 74, def: 57, spd: 76, hp: 252, stats: {str:68, spd:76, abi:86, iq:80, dur:70}, color: "#1e3a8a", img: "https://media.kitsu.app/character/105901/image/762b0293d9cd5de95289ea8a9b072b9e.jpg" },
  { id: "sukuna", name: "Sukuna", anime: "Jujutsu Kaisen", move: "Dismantle", atk: 80, def: 68, spd: 88, hp: 281, stats: {str:87, spd:88, abi:94, iq:90, dur:88}, color: "#dc2626", img: "https://media.kitsu.app/character/105906/image/de1a29b96b9a8d7eddb6940249d71cd8.jpg" },
  { id: "yuta", name: "Yuta", anime: "Jujutsu Kaisen", move: "Rika", atk: 76, def: 64, spd: 84, hp: 271, stats: {str:84, spd:84, abi:90, iq:78, dur:82}, color: "#1e3a8a", img: "https://media.kitsu.app/character/105900/image/c18c5241b9bc03f730db4f8eee567edb.jpg" },
  { id: "toji", name: "Toji", anime: "Jujutsu Kaisen", move: "Playful Cloud", atk: 72, def: 64, spd: 87, hp: 271, stats: {str:84, spd:87, abi:72, iq:80, dur:82}, color: "#16a34a", img: "https://media.kitsu.app/character/105905/image/d2a5b01f4b2b1a545c9d39f61381b887.jpg" },
  // ---------- Demon Slayer ----------
  { id: "tanjiro", name: "Tanjiro", anime: "Demon Slayer", move: "Hinokami Kagura", atk: 72, def: 62, spd: 80, hp: 265, stats: {str:76, spd:80, abi:84, iq:75, dur:78}, color: "#dc2626", img: "https://media.kitsu.app/characters/images/75716/original.jpg" },
  { id: "nezuko", name: "Nezuko", anime: "Demon Slayer", move: "Exploding Blood", atk: 67, def: 65, spd: 82, hp: 273, stats: {str:78, spd:82, abi:80, iq:50, dur:83}, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/74558/original.jpg" },
  { id: "zenitsu", name: "Zenitsu", anime: "Demon Slayer", move: "Thunderclap and Flash", atk: 66, def: 57, spd: 84, hp: 252, stats: {str:70, spd:84, abi:78, iq:55, dur:70}, color: "#facc15", img: "https://media.kitsu.app/characters/images/85514/original.jpg" },
  { id: "rengoku", name: "Rengoku", anime: "Demon Slayer", move: "Flame Breathing", atk: 71, def: 62, spd: 84, hp: 265, stats: {str:80, spd:84, abi:82, iq:75, dur:78}, color: "#f97316", img: "images/characters/rengoku.png" },
  { id: "muzan", name: "Muzan", anime: "Demon Slayer", move: "Blood Demon Art", atk: 75, def: 68, spd: 86, hp: 282, stats: {str:84, spd:86, abi:88, iq:82, dur:89}, color: "#111827", img: "images/characters/muzan.jpg" },
  // ---------- My Hero Academia ----------
  { id: "deku", name: "Deku", anime: "My Hero Academia", move: "Detroit Smash", atk: 76, def: 63, spd: 78, hp: 268, stats: {str:82, spd:78, abi:88, iq:85, dur:80}, color: "#1e8c46", img: "https://media.kitsu.app/characters/images/61663/original.jpg" },
  { id: "bakugo", name: "Bakugo", anime: "My Hero Academia", move: "Howitzer Impact", atk: 73, def: 62, spd: 82, hp: 265, stats: {str:80, spd:82, abi:86, iq:75, dur:78}, color: "#f97316", img: "https://media.kitsu.app/characters/images/61661/original.jpg" },
  { id: "todoroki", name: "Todoroki", anime: "My Hero Academia", move: "Heaven-Piercing Ice Wall", atk: 77, def: 62, spd: 78, hp: 265, stats: {str:80, spd:78, abi:90, iq:80, dur:78}, color: "#7dd3fc", img: "https://media.kitsu.app/characters/images/61664/original.jpg" },
  { id: "allmight", name: "All Might", anime: "My Hero Academia", move: "United States of Smash", atk: 77, def: 68, spd: 87, hp: 281, stats: {str:90, spd:87, abi:92, iq:70, dur:88}, color: "#2563eb", img: "https://media.kitsu.app/characters/images/61660/original.jpg" },
  { id: "shigaraki", name: "Shigaraki", anime: "My Hero Academia", move: "Decay", atk: 77, def: 68, spd: 85, hp: 281, stats: {str:87, spd:85, abi:92, iq:75, dur:88}, color: "#6b7280", img: "https://media.kitsu.app/characters/images/87109/original.jpg" },
  // ---------- Hunter x Hunter ----------
  { id: "gon", name: "Gon", anime: "Hunter x Hunter", move: "Jajanken: Rock", atk: 69, def: 66, spd: 78, hp: 276, stats: {str:78, spd:78, abi:82, iq:60, dur:85}, color: "#16a34a", img: "https://media.kitsu.app/characters/images/2816/original.jpg" },
  { id: "killua", name: "Killua", anime: "Hunter x Hunter", move: "Godspeed", atk: 75, def: 63, spd: 89, hp: 268, stats: {str:76, spd:89, abi:86, iq:88, dur:80}, color: "#93c5fd", img: "https://media.kitsu.app/characters/images/2818/original.jpg" },
  { id: "hisoka", name: "Hisoka", anime: "Hunter x Hunter", move: "Bungee Gum", atk: 75, def: 64, spd: 88, hp: 271, stats: {str:84, spd:88, abi:86, iq:89, dur:82}, color: "#f472b6", img: "https://media.kitsu.app/characters/images/2819/original.jpg" },
  { id: "kurapika", name: "Kurapika", anime: "Hunter x Hunter", move: "Chain Jail", atk: 75, def: 62, spd: 82, hp: 265, stats: {str:78, spd:82, abi:85, iq:90, dur:78}, color: "#fde68a", img: "https://media.kitsu.app/characters/images/2815/original.jpg" },
  // ---------- One Punch Man ----------
  { id: "saitama", name: "Saitama", anime: "One Punch Man", move: "Serious Punch", atk: 79, def: 74, spd: 99, hp: 298, stats: {str:99, spd:99, abi:62, iq:50, dur:99}, color: "#facc15", img: "https://media.kitsu.app/characters/images/57048/original.jpg" },
  { id: "genos", name: "Genos", anime: "One Punch Man", move: "Incineration Cannon", atk: 72, def: 62, spd: 82, hp: 265, stats: {str:80, spd:82, abi:84, iq:75, dur:78}, color: "#fde047", img: "https://media.kitsu.app/characters/images/57047/original.jpg" },
  { id: "garou", name: "Garou", anime: "One Punch Man", move: "Whirlwind Iron Cutting Fist", atk: 77, def: 69, spd: 90, hp: 284, stats: {str:90, spd:90, abi:88, iq:80, dur:90}, color: "#dc2626", img: "images/characters/garou.png" },
  // ---------- Attack on Titan ----------
  { id: "eren", name: "Eren", anime: "Attack on Titan", move: "Attack Titan", atk: 70, def: 62, spd: 70, hp: 265, stats: {str:76, spd:70, abi:82, iq:70, dur:78}, color: "#78350f", img: "https://media.kitsu.app/characters/images/38507/original.jpg" },
  { id: "levi", name: "Levi", anime: "Attack on Titan", move: "ODM Spin Attack", atk: 68, def: 58, spd: 84, hp: 255, stats: {str:74, spd:84, abi:76, iq:85, dur:72}, color: "#6b7280", img: "https://media.kitsu.app/characters/images/39556/original.jpg" },
  { id: "mikasa", name: "Mikasa", anime: "Attack on Titan", move: "Dual Blade", atk: 66, def: 59, spd: 81, hp: 258, stats: {str:73, spd:81, abi:74, iq:75, dur:74}, color: "#dc2626", img: "https://media.kitsu.app/characters/images/38505/original.jpg" },
  // ---------- JoJo's Bizarre Adventure ----------
  { id: "jotaro", name: "Jotaro", anime: "JoJo's Bizarre Adventure", move: "Star Platinum Rush", atk: 76, def: 62, spd: 90, hp: 265, stats: {str:80, spd:90, abi:89, iq:85, dur:78}, color: "#1e3a8a", img: "https://media.kitsu.app/characters/images/9483/original.jpg" },
  { id: "dio", name: "Dio", anime: "JoJo's Bizarre Adventure", move: "The World", atk: 78, def: 65, spd: 88, hp: 274, stats: {str:84, spd:88, abi:92, iq:85, dur:84}, color: "#fde68a", img: "https://media.kitsu.app/characters/images/9486/original.jpg" },
  { id: "giorno", name: "Giorno", anime: "JoJo's Bizarre Adventure", move: "Gold Experience", atk: 78, def: 63, spd: 82, hp: 268, stats: {str:78, spd:82, abi:92, iq:85, dur:80}, color: "#fde68a", img: "https://media.kitsu.app/characters/images/48031/original.jpg" },
  { id: "josuke", name: "Josuke", anime: "JoJo's Bizarre Adventure", move: "Crazy Diamond", atk: 74, def: 63, spd: 78, hp: 268, stats: {str:76, spd:78, abi:88, iq:70, dur:80}, color: "#f472b6", img: "https://media.kitsu.app/characters/images/48013/original.jpg" },
  // ---------- Black Clover ----------
  { id: "asta", name: "Asta", anime: "Black Clover", move: "Demon-Slayer Sword", atk: 72, def: 67, spd: 82, hp: 278, stats: {str:80, spd:82, abi:88, iq:55, dur:86}, color: "#111827", img: "https://media.kitsu.app/characters/images/59577/original.jpg" },
  { id: "yuno", name: "Yuno", anime: "Black Clover", move: "Spirit of Zephyr", atk: 76, def: 62, spd: 86, hp: 265, stats: {str:76, spd:86, abi:89, iq:80, dur:78}, color: "#fde68a", img: "https://media.kitsu.app/characters/images/59576/original.jpg" },
  // ---------- Fairy Tail ----------
  { id: "natsu", name: "Natsu", anime: "Fairy Tail", move: "Fire Dragon's Roar", atk: 72, def: 68, spd: 80, hp: 281, stats: {str:84, spd:80, abi:88, iq:55, dur:88}, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/29657/original.jpg" },
  { id: "erza", name: "Erza", anime: "Fairy Tail", move: "Heaven's Wheel", atk: 77, def: 68, spd: 80, hp: 281, stats: {str:84, spd:80, abi:90, iq:80, dur:88}, color: "#dc2626", img: "https://media.kitsu.app/characters/images/29661/original.jpg" },
  // ---------- Chainsaw Man ----------
  { id: "denji", name: "Denji", anime: "Chainsaw Man", move: "Chainsaw Slash", atk: 69, def: 64, spd: 80, hp: 271, stats: {str:82, spd:80, abi:84, iq:45, dur:82}, color: "#fde68a", img: "https://media.kitsu.app/character/105893/image/4816138b1551ed135da1c81062d21e4b.jpg" },
  { id: "makima", name: "Makima", anime: "Chainsaw Man", move: "Bang", atk: 79, def: 68, spd: 86, hp: 281, stats: {str:78, spd:86, abi:92, iq:95, dur:88}, color: "#dc2626", img: "https://media.kitsu.app/character/105895/image/3eeb01492976a919fd30d9b368d57924.jpg" },
  { id: "power", name: "Power", anime: "Chainsaw Man", move: "Blood Hammer", atk: 67, def: 62, spd: 78, hp: 265, stats: {str:78, spd:78, abi:80, iq:50, dur:78}, color: "#fde68a", img: "https://media.kitsu.app/character/105896/image/b9836f12f41fe572534cc4b983e36479.jpg" },
  // ---------- Lainnya (viral + lama) ----------
  { id: "jinwoo", name: "Sung Jinwoo", anime: "Solo Leveling", move: "Shadow Army", atk: 80, def: 70, spd: 90, hp: 287, stats: {str:89, spd:90, abi:95, iq:80, dur:92}, color: "#7c3aed", img: "images/characters/jinwoo.png" },
  { id: "mob", name: "Mob", anime: "Mob Psycho 100", move: "100% Explosion", atk: 77, def: 63, spd: 76, hp: 268, stats: {str:55, spd:76, abi:93, iq:65, dur:80}, color: "#111827", img: "https://media.kitsu.app/characters/images/66790/original.jpg" },
  { id: "edward", name: "Edward Elric", anime: "Fullmetal Alchemist", move: "Alchemy", atk: 74, def: 57, spd: 75, hp: 252, stats: {str:65, spd:75, abi:84, iq:88, dur:70}, color: "#fde68a", img: "https://media.kitsu.app/characters/images/2536/original.jpg" },
  { id: "kaneki", name: "Kaneki", anime: "Tokyo Ghoul", move: "Kagune", atk: 72, def: 64, spd: 81, hp: 271, stats: {str:79, spd:81, abi:83, iq:75, dur:82}, color: "#f8fafc", img: "https://media.kitsu.app/characters/images/48622/original.jpg" },
  { id: "kirito", name: "Kirito", anime: "Sword Art Online", move: "Starburst Stream", atk: 69, def: 58, spd: 81, hp: 255, stats: {str:75, spd:81, abi:79, iq:80, dur:72}, color: "#111827", img: "https://media.kitsu.app/characters/images/35729/original.jpg" },
  { id: "gintoki", name: "Gintoki", anime: "Gintama", move: "Lake Toya", atk: 66, def: 60, spd: 77, hp: 260, stats: {str:74, spd:77, abi:72, iq:82, dur:75}, color: "#e5e7eb", img: "https://media.kitsu.app/characters/images/11441/original.jpg" },
  // ---------- One Piece (baru v2) ----------
  { id: "blackbeard", name: "Marshall D. Teach", anime: "One Piece", move: "Black Hole", atk: 79, def: 65, spd: 68, hp: 274, color: "#111827", img: "https://media.kitsu.app/characters/images/866/original.jpg", stats: {str:84, spd:68, abi:93, iq:88, dur:84} },
  { id: "chopper", name: "Tony Tony Chopper", anime: "One Piece", move: "Monster Point", atk: 69, def: 62, spd: 74, hp: 265, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/414/original.jpg", stats: {str:78, spd:74, abi:78, iq:82, dur:78} },
  { id: "franky", name: "Franky", anime: "One Piece", move: "Radical Beam", atk: 74, def: 64, spd: 62, hp: 271, color: "#3b82f6", img: "https://media.kitsu.app/characters/images/406/original.jpg", stats: {str:80, spd:62, abi:86, iq:80, dur:82} },
  { id: "jinbe", name: "Jinbe", anime: "One Piece", move: "Fish-Man Karate: 5000 Brick Fist", atk: 72, def: 65, spd: 74, hp: 274, color: "#0ea5e9", img: "https://media.kitsu.app/characters/images/498/original.jpg", stats: {str:82, spd:74, abi:83, iq:82, dur:84} },
  { id: "yamato", name: "Yamato", anime: "One Piece", move: "Thunder Bagua", atk: 74, def: 67, spd: 86, hp: 278, color: "#f97316", img: "images/characters/yamato.png", stats: {str:87, spd:86, abi:88, iq:68, dur:86} },
  // ---------- Dragon Ball (baru v2) ----------
  { id: "android_17", name: "Android 17", anime: "Dragon Ball", move: "Android Barrier", atk: 75, def: 70, spd: 90, hp: 287, color: "#22c55e", img: "https://media.kitsu.app/characters/images/4206/original.jpg", stats: {str:86, spd:90, abi:88, iq:84, dur:92} },
  { id: "android_18", name: "Android 18", anime: "Dragon Ball", move: "Infinity Bullet", atk: 73, def: 68, spd: 86, hp: 281, color: "#facc15", img: "https://media.kitsu.app/characters/images/4211/original.jpg", stats: {str:84, spd:86, abi:86, iq:74, dur:88} },
  { id: "trunks", name: "Trunks", anime: "Dragon Ball", move: "Sword of Hope", atk: 76, def: 68, spd: 90, hp: 281, color: "#a78bfa", img: "https://media.kitsu.app/characters/images/86951/original.jpg", stats: {str:91, spd:90, abi:91, iq:72, dur:88} },
  { id: "whis", name: "Whis", anime: "Dragon Ball", move: "Ultra Instinct", atk: 84, def: 74, spd: 99, hp: 298, color: "#93c5fd", img: "https://media.kitsu.app/characters/images/37888/original.jpg", stats: {str:99, spd:99, abi:99, iq:92, dur:99} },
  // ---------- Naruto (baru v2) ----------
  { id: "obito", name: "Obito Uchiha", anime: "Naruto", move: "Kamui", atk: 79, def: 67, spd: 90, hp: 278, color: "#f97316", img: "images/characters/obito_juubi.webp", stats: {str:83, spd:90, abi:93, iq:88, dur:86} },
  { id: "orochimaru", name: "Orochimaru", anime: "Naruto", move: "Edo Tensei", atk: 78, def: 67, spd: 82, hp: 278, color: "#a3e635", img: "https://media.kitsu.app/characters/images/227/original.jpg", stats: {str:80, spd:82, abi:90, iq:90, dur:86} },
  { id: "shikamaru", name: "Shikamaru Nara", anime: "Naruto", move: "Shadow Possession Jutsu", atk: 70, def: 52, spd: 66, hp: 239, color: "#4ade80", img: "https://media.kitsu.app/characters/images/372/original.jpg", stats: {str:58, spd:66, abi:78, iq:89, dur:62} },
  { id: "tsunade", name: "Tsunade", anime: "Naruto", move: "Creation Rebirth", atk: 75, def: 68, spd: 72, hp: 281, color: "#fbbf24", img: "https://media.kitsu.app/characters/images/229/original.jpg", stats: {str:87, spd:72, abi:86, iq:84, dur:88} },
  // ---------- Bleach (baru v2) ----------
  { id: "grimmjow", name: "Grimmjow Jaegerjaquez", anime: "Bleach", move: "Desgarron", atk: 74, def: 67, spd: 90, hp: 278, color: "#38bdf8", img: "https://media.kitsu.app/characters/images/5593/original.jpg", stats: {str:88, spd:90, abi:88, iq:70, dur:86} },
  { id: "renji", name: "Renji Abarai", anime: "Bleach", move: "Hihio Zabimaru", atk: 72, def: 67, spd: 84, hp: 278, color: "#ef4444", img: "https://media.kitsu.app/characters/images/5537/original.jpg", stats: {str:86, spd:84, abi:86, iq:58, dur:86} },
  { id: "toshiro", name: "Toshiro Hitsugaya", anime: "Bleach", move: "Daiguren Hyorinmaru", atk: 78, def: 64, spd: 86, hp: 271, color: "#7dd3fc", img: "https://media.kitsu.app/characters/images/5578/original.jpg", stats: {str:78, spd:86, abi:90, iq:88, dur:82} },
  { id: "yoruichi", name: "Yoruichi Shihoin", anime: "Bleach", move: "Shunko", atk: 78, def: 63, spd: 92, hp: 268, color: "#f59e0b", img: "https://media.kitsu.app/characters/images/5666/original.jpg", stats: {str:84, spd:92, abi:92, iq:88, dur:80} },
  // ---------- Jujutsu Kaisen (baru v2) ----------
  { id: "kenjaku", name: "Kenjaku", anime: "Jujutsu Kaisen", move: "Maximum: Uzumaki", atk: 79, def: 64, spd: 84, hp: 271, color: "#f472b6", img: "https://media.kitsu.app/character/105904/image/c63ccde661eaad1a7bace91a91f4e97e.jpg", stats: {str:78, spd:84, abi:91, iq:97, dur:82} },
  { id: "mahito", name: "Mahito", anime: "Jujutsu Kaisen", move: "Idle Transfiguration", atk: 76, def: 66, spd: 86, hp: 276, color: "#c084fc", img: "https://media.kitsu.app/character/105912/image/f93eadaeb425d08c3d32622349eaa6ff.jpg", stats: {str:80, spd:86, abi:90, iq:78, dur:85} },
  { id: "maki", name: "Maki Zenin", anime: "Jujutsu Kaisen", move: "Split Soul Katana", atk: 72, def: 65, spd: 87, hp: 273, color: "#84cc16", img: "https://media.kitsu.app/character/105909/image/978c0b75541db15e14d9c7f12ae2b681.jpg", stats: {str:84, spd:87, abi:78, iq:80, dur:83} },
  { id: "nobara", name: "Nobara Kugisaki", anime: "Jujutsu Kaisen", move: "Resonance", atk: 72, def: 56, spd: 74, hp: 249, color: "#fb923c", img: "https://media.kitsu.app/character/105903/image/293753a40af0f34df05532a4f413724d.jpg", stats: {str:66, spd:74, abi:84, iq:78, dur:68} },
  // ---------- Demon Slayer (baru v2) ----------
  { id: "akaza", name: "Akaza", anime: "Demon Slayer", move: "Destructive Death: Compass Needle", atk: 72, def: 67, spd: 85, hp: 278, color: "#f472b6", img: "images/characters/akaza.png", stats: {str:82, spd:85, abi:84, iq:80, dur:86} },
  { id: "giyu", name: "Giyu Tomioka", anime: "Demon Slayer", move: "Eleventh Form: Dead Calm", atk: 72, def: 63, spd: 88, hp: 268, color: "#3b82f6", img: "images/characters/giyu.png", stats: {str:79, spd:88, abi:83, iq:78, dur:80} },
  { id: "inosuke", name: "Inosuke Hashibira", anime: "Demon Slayer", move: "Seventh Fang: Spatial Awareness", atk: 67, def: 62, spd: 84, hp: 265, color: "#4ade80", img: "https://media.kitsu.app/characters/images/85908/original.jpg", stats: {str:77, spd:84, abi:80, iq:52, dur:78} },
  // ---------- My Hero Academia (baru v2) ----------
  { id: "endeavor", name: "Endeavor", anime: "My Hero Academia", move: "Prominence Burn", atk: 76, def: 65, spd: 84, hp: 273, color: "#f97316", img: "https://media.kitsu.app/characters/images/94227/original.jpg", stats: {str:82, spd:84, abi:89, iq:82, dur:83} },
  { id: "kirishima", name: "Eijiro Kirishima", anime: "My Hero Academia", move: "Red Riot Unbreakable", atk: 68, def: 65, spd: 72, hp: 274, color: "#ef4444", img: "https://media.kitsu.app/characters/images/61676/original.jpg", stats: {str:80, spd:72, abi:78, iq:62, dur:84} },
  { id: "ochaco", name: "Ochaco Uraraka", anime: "My Hero Academia", move: "Meteor Storm", atk: 74, def: 57, spd: 74, hp: 252, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/61665/original.jpg", stats: {str:62, spd:74, abi:86, iq:78, dur:70} },
  // ---------- Hunter x Hunter (baru v2) ----------
  { id: "chrollo", name: "Chrollo Lucilfer", anime: "Hunter x Hunter", move: "Skill Hunter (Bandit's Secret) - curi Nen orang lain", atk: 77, def: 64, spd: 86, hp: 271, color: "#111827", img: "https://media.kitsu.app/characters/images/2886/original.jpg", stats: {str:80, spd:86, abi:89, iq:92, dur:82} },
  { id: "meruem", name: "Meruem", anime: "Hunter x Hunter", move: "Aura Synthesis - makan Nen user jadi makin kuat", atk: 78, def: 68, spd: 89, hp: 282, color: "#a78bfa", img: "https://media.kitsu.app/characters/images/39356/original.jpg", stats: {str:88, spd:89, abi:90, iq:95, dur:89} },
  { id: "netero", name: "Isaac Netero", anime: "Hunter x Hunter", move: "100-Type Guanyin Bodhisattva", atk: 77, def: 64, spd: 90, hp: 270, color: "#fbbf24", img: "https://media.kitsu.app/characters/images/2887/original.jpg", stats: {str:82, spd:90, abi:89, iq:88, dur:81} },
  // ---------- JoJo's Bizarre Adventure (baru v2) ----------
  { id: "diavolo", name: "Diavolo", anime: "JoJo's Bizarre Adventure", move: "King Crimson - hapus waktu 10 detik + Epitaph", atk: 78, def: 61, spd: 90, hp: 262, color: "#ef4444", img: "https://media.kitsu.app/characters/images/48028/original.jpg", stats: {str:83, spd:90, abi:92, iq:86, dur:76} },
  { id: "johnny", name: "Johnny Joestar", anime: "JoJo's Bizarre Adventure", move: "Tusk Act 4 - Infinite Rotation (Golden Spin)", atk: 79, def: 53, spd: 70, hp: 242, color: "#38bdf8", img: "https://media.kitsu.app/characters/images/46354/original.jpg", stats: {str:50, spd:70, abi:94, iq:82, dur:64} },
  { id: "jolyne", name: "Jolyne Cujoh", anime: "JoJo's Bizarre Adventure", move: "Stone Free - tubuh jadi benang", atk: 75, def: 65, spd: 82, hp: 274, color: "#f472b6", img: "https://media.kitsu.app/characters/images/47287/original.jpg", stats: {str:75, spd:82, abi:88, iq:84, dur:84} },
  { id: "jonathan", name: "Jonathan Joestar", anime: "JoJo's Bizarre Adventure", move: "Hamon Overdrive - Sunlight Yellow Overdrive", atk: 72, def: 65, spd: 78, hp: 274, color: "#3b82f6", img: "https://media.kitsu.app/characters/images/24526/original.jpg", stats: {str:84, spd:78, abi:80, iq:72, dur:84} },
  { id: "joseph", name: "Joseph Joestar", anime: "JoJo's Bizarre Adventure", move: "Hermit Purple + Hamon - ramal lewat kamera & jerat Hamon", atk: 72, def: 62, spd: 80, hp: 265, color: "#f59e0b", img: "https://media.kitsu.app/characters/images/9481/original.png", stats: {str:76, spd:80, abi:82, iq:91, dur:78} },
  { id: "kars", name: "Kars", anime: "JoJo's Bizarre Adventure", move: "Ultimate Lifeform - Hamon 100x + ubah DNA makhluk apa pun", atk: 78, def: 70, spd: 83, hp: 287, color: "#a78bfa", img: "https://media.kitsu.app/characters/images/37771/original.jpg", stats: {str:82, spd:83, abi:90, iq:88, dur:92} },
  { id: "kira", name: "Yoshikage Kira", anime: "JoJo's Bizarre Adventure", move: "Killer Queen - ubah apa pun jadi bom + Bites the Dust", atk: 78, def: 62, spd: 82, hp: 265, color: "#facc15", img: "https://media.kitsu.app/characters/images/48015/original.jpg", stats: {str:74, spd:82, abi:90, iq:88, dur:78} },
  { id: "pucci", name: "Enrico Pucci", anime: "JoJo's Bizarre Adventure", move: "Made in Heaven - percepat waktu sampai reset semesta", atk: 81, def: 62, spd: 99, hp: 265, color: "#f8fafc", img: "https://media.kitsu.app/characters/images/48045/original.jpg", stats: {str:64, spd:99, abi:95, iq:88, dur:78} },
  // ---------- One Punch Man (baru v2) ----------
  { id: "bang", name: "Bang", anime: "One Punch Man", move: "Water Stream Rock Smashing Fist", atk: 76, def: 64, spd: 90, hp: 271, color: "#fbbf24", img: "https://media.kitsu.app/characters/images/57078/original.jpg", stats: {str:86, spd:90, abi:88, iq:88, dur:82} },
  { id: "tatsumaki", name: "Tatsumaki", anime: "One Punch Man", move: "Psychokinesis - angkat Z-City & tornado psikis", atk: 78, def: 67, spd: 88, hp: 278, color: "#22c55e", img: "https://media.kitsu.app/characters/images/57052/original.jpg", stats: {str:68, spd:88, abi:94, iq:76, dur:86} },
  // ---------- Attack on Titan (baru v2) ----------
  { id: "armin", name: "Armin Arlert", anime: "Attack on Titan", move: "Colossal Titan - ledakan transformasi + uap panas", atk: 65, def: 52, spd: 62, hp: 239, color: "#facc15", img: "https://media.kitsu.app/characters/images/38506/original.jpg", stats: {str:58, spd:62, abi:70, iq:89, dur:62} },
  { id: "reiner", name: "Reiner Braun", anime: "Attack on Titan", move: "Armored Titan - tubuh baja tak tembus pedang", atk: 62, def: 57, spd: 70, hp: 252, color: "#94a3b8", img: "https://media.kitsu.app/characters/images/39811/original.jpg", stats: {str:68, spd:70, abi:68, iq:74, dur:70} },
  { id: "zeke", name: "Zeke Yeager", anime: "Attack on Titan", move: "Beast Titan - lempar batu presisi + teriakan ubah Titan", atk: 69, def: 55, spd: 68, hp: 246, color: "#f97316", img: "https://media.kitsu.app/character/89442/image/79015f65d0dcd9a024b9a1f68499792c.jpg", stats: {str:62, spd:68, abi:76, iq:88, dur:66} },
  { id: "colossal_titan", name: "Colossal Titan", anime: "Attack on Titan", move: "Ledakan Transformasi + Uap Panas", atk: 72, def: 64, spd: 48, hp: 271, color: "#dc2626", img: "images/characters/colossal_titan.webp", stats: {str:84, spd:48, abi:84, iq:72, dur:82} },
  { id: "armored_titan", name: "Armored Titan", anime: "Attack on Titan", move: "Tubuh Baja Tak Tembus Pedang", atk: 69, def: 65, spd: 66, hp: 274, color: "#d97706", img: "images/characters/armored_titan.webp", stats: {str:79, spd:66, abi:74, iq:72, dur:84} },
  { id: "beast_titan", name: "Beast Titan", anime: "Attack on Titan", move: "Lempar Batu Presisi + Teriakan Ubah Titan", atk: 72, def: 62, spd: 74, hp: 265, color: "#92400e", img: "images/characters/beast_titan.webp", stats: {str:78, spd:74, abi:82, iq:88, dur:78} },
  { id: "attack_titan", name: "Attack Titan", anime: "Attack on Titan", move: "Tinju + Pengerasan (Hardening)", atk: 70, def: 64, spd: 74, hp: 270, color: "#57534e", img: "images/characters/attack_titan.webp", stats: {str:80, spd:74, abi:78, iq:78, dur:81} },
  { id: "founding_titan", name: "Founding Titan", anime: "Attack on Titan", move: "Kendali Semua Titan + Rumbling", atk: 75, def: 65, spd: 65, hp: 274, color: "#7c3aed", img: "images/characters/founding_titan.webp", stats: {str:84, spd:65, abi:88, iq:82, dur:84} },
  // ---------- Chainsaw Man (baru v2) ----------
  { id: "aki", name: "Aki Hayakawa", anime: "Chainsaw Man", move: "Kon! Fox Devil", atk: 72, def: 58, spd: 82, hp: 255, color: "#3b82f6", img: "images/characters/aki.png", stats: {str:74, spd:82, abi:83, iq:78, dur:72} },
  { id: "reze", name: "Reze", anime: "Chainsaw Man", move: "Bomb Explosion", atk: 74, def: 64, spd: 88, hp: 271, color: "#a78bfa", img: "https://media.kitsu.app/character/105933/image/352d67824c4d1e47df24f96f1804a0ac.jpg", stats: {str:84, spd:88, abi:86, iq:80, dur:82} },
  // ---------- Black Clover (baru v2) ----------
  { id: "julius", name: "Julius Novachrono", anime: "Black Clover", move: "Chrono Stasis", atk: 80, def: 62, spd: 95, hp: 265, color: "#facc15", img: "https://media.kitsu.app/characters/images/79339/original.jpg", stats: {str:78, spd:95, abi:94, iq:90, dur:78} },
  { id: "noelle", name: "Noelle Silva", anime: "Black Clover", move: "Sea Dragon's Roar", atk: 77, def: 64, spd: 84, hp: 271, color: "#38bdf8", img: "https://media.kitsu.app/characters/images/64357/original.jpg", stats: {str:72, spd:84, abi:92, iq:70, dur:82} },
  { id: "yami", name: "Yami Sukehiro", anime: "Black Clover", move: "Dark Cloaked Dimension Slash", atk: 76, def: 66, spd: 86, hp: 276, color: "#111827", img: "https://media.kitsu.app/characters/images/76481/original.jpg", stats: {str:84, spd:86, abi:90, iq:78, dur:85} },
  // ---------- Fairy Tail (baru v2) ----------
  { id: "gray", name: "Gray Fullbuster", anime: "Fairy Tail", move: "Ice-Make: Lance", atk: 75, def: 65, spd: 80, hp: 274, color: "#94a3b8", img: "https://media.kitsu.app/characters/images/29658/original.jpg", stats: {str:80, spd:80, abi:88, iq:82, dur:84} },
  { id: "laxus", name: "Laxus Dreyar", anime: "Fairy Tail", move: "Lightning Dragon's Roar", atk: 75, def: 66, spd: 86, hp: 276, color: "#fbbf24", img: "https://media.kitsu.app/characters/images/29801/original.jpg", stats: {str:86, spd:86, abi:89, iq:72, dur:85} },
  { id: "lucy", name: "Lucy Heartfilia", anime: "Fairy Tail", move: "Urano Metria", atk: 77, def: 58, spd: 76, hp: 255, color: "#facc15", img: "https://media.kitsu.app/characters/images/29659/original.jpg", stats: {str:62, spd:76, abi:90, iq:85, dur:72} },
  // ---------- Solo Leveling (baru v2) ----------
  { id: "beru", name: "Beru", anime: "Solo Leveling", move: "Gluttony", atk: 75, def: 67, spd: 90, hp: 279, color: "#a78bfa", img: "images/characters/beru.png", stats: {str:86, spd:90, abi:89, iq:78, dur:87} },
  { id: "cha_haein", name: "Cha Hae-In", anime: "Solo Leveling", move: "Sword Dance", atk: 72, def: 61, spd: 83, hp: 262, color: "#f9a8d4", img: "images/characters/cha_haein.png", stats: {str:77, spd:83, abi:82, iq:82, dur:76} },
  { id: "igris", name: "Igris", anime: "Solo Leveling", move: "Dominator's Touch", atk: 77, def: 66, spd: 88, hp: 276, color: "#ef4444", img: "images/characters/igris.png", stats: {str:84, spd:88, abi:90, iq:85, dur:85} },
  // ---------- Mob Psycho 100 (baru v2) ----------
  { id: "teruki", name: "Teruki Hanazawa", anime: "Mob Psycho 100", move: "Psychic Whirlwind", atk: 74, def: 62, spd: 85, hp: 265, color: "#facc15", img: "images/characters/teruki.png", stats: {str:60, spd:85, abi:85, iq:82, dur:78} },
  // ---------- Fullmetal Alchemist (baru v2) ----------
  { id: "alphonse", name: "Alphonse Elric", anime: "Fullmetal Alchemist", move: "Alchemic Transmutation", atk: 72, def: 63, spd: 72, hp: 268, color: "#94a3b8", img: "https://media.kitsu.app/characters/images/2537/original.jpg", stats: {str:74, spd:72, abi:82, iq:84, dur:80} },
  { id: "roy", name: "Roy Mustang", anime: "Fullmetal Alchemist", move: "Flame Alchemy", atk: 74, def: 52, spd: 78, hp: 239, color: "#ef4444", img: "https://media.kitsu.app/characters/images/2599/original.jpg", stats: {str:62, spd:78, abi:85, iq:86, dur:62} },
  { id: "scar", name: "Scar", anime: "Fullmetal Alchemist", move: "Deconstruction Alchemy", atk: 71, def: 59, spd: 80, hp: 258, color: "#f97316", img: "https://media.kitsu.app/characters/images/2538/original.jpg", stats: {str:76, spd:80, abi:82, iq:74, dur:74} },
  // ---------- Tokyo Ghoul (baru v2) ----------
  { id: "arima", name: "Kishou Arima", anime: "Tokyo Ghoul", move: "IXA", atk: 72, def: 61, spd: 84, hp: 262, color: "#f8fafc", img: "https://media.kitsu.app/characters/images/58383/original.jpg", stats: {str:78, spd:84, abi:82, iq:86, dur:76} },
  { id: "touka", name: "Touka Kirishima", anime: "Tokyo Ghoul", move: "Ukaku Kagune", atk: 68, def: 58, spd: 81, hp: 254, color: "#c084fc", img: "https://media.kitsu.app/characters/images/48623/original.jpg", stats: {str:72, spd:81, abi:78, iq:72, dur:71} },
  // ---------- Sword Art Online (baru v2) ----------
  { id: "asuna", name: "Asuna Yuuki", anime: "Sword Art Online", move: "Mother's Rosario", atk: 71, def: 58, spd: 82, hp: 254, color: "#f9a8d4", img: "https://media.kitsu.app/characters/images/35731/original.jpg", stats: {str:74, spd:82, abi:80, iq:84, dur:71} },
  { id: "heathcliff", name: "Heathcliff", anime: "Sword Art Online", move: "Holy Sword", atk: 78, def: 69, spd: 76, hp: 284, color: "#fbbf24", img: "https://media.kitsu.app/characters/images/35741/original.jpg", stats: {str:76, spd:76, abi:90, iq:88, dur:90} },
  // ---------- Gintama (baru v2) ----------
  { id: "hijikata", name: "Toshiro Hijikata", anime: "Gintama", move: "Muramasha Slash", atk: 66, def: 59, spd: 76, hp: 257, color: "#38bdf8", img: "https://media.kitsu.app/characters/images/11583/original.jpg", stats: {str:72, spd:76, abi:70, iq:82, dur:73} },
  { id: "kagura", name: "Kagura", anime: "Gintama", move: "Yato Mode", atk: 68, def: 62, spd: 81, hp: 265, color: "#fb923c", img: "https://media.kitsu.app/characters/images/11440/original.jpg", stats: {str:80, spd:81, abi:72, iq:62, dur:78} },
];

const RARITIES = {
  Common: { weight: 25, color: "#b8b8b8" },
  Rare: { weight: 33, color: "#3c8cff" },
  Epic: { weight: 24, color: "#aa50ff" },
  Legendary: { weight: 11, color: "#ffb400" },
  Secret: { weight: 7, color: "#00d4ff" },
};

function charAvg(c) {
  var s = c.stats;
  return (s.str + s.spd + s.abi + s.iq + s.dur) / 5;
}
function rarityOfAvg(a) {
  if (a >= 91) return "Secret";
  if (a >= 87) return "Legendary";
  if (a >= 81) return "Epic";
  if (a >= 73) return "Rare";
  return "Common";
}
function rarityOf(c) { return rarityOfAvg(charAvg(c)); }

// Indeks sekali bangun (roster statis): lookup id, pool per rarity, dan
// kunci pencarian lowercase — biar roll/search tidak filter+toLowerCase
// ulang 159 karakter tiap panggilan. Urutan pool & bobot sama persis
// dengan filter lama (urutan CHARACTERS dipertahankan).
const CHAR_BY_ID = new Map();
const RARITY_POOLS = {};
const CHAR_SEARCH_KEYS = new Map();
const RARITY_ROLL = []; // [ [batasKumulatif, rarity], ... ] urutan RARITIES
var RARITY_TOTAL = 0;
(function buildCharIndexes() {
  var total = 0, r, i, c;
  for (r in RARITIES) { RARITY_POOLS[r] = []; total += RARITIES[r].weight; }
  var acc = 0;
  RARITY_TOTAL = total;
  for (r in RARITIES) { acc += RARITIES[r].weight; RARITY_ROLL.push([acc, r]); }
  for (i = 0; i < CHARACTERS.length; i++) {
    c = CHARACTERS[i];
    CHAR_BY_ID.set(c.id, c);
    RARITY_POOLS[rarityOf(c)].push(c);
    CHAR_SEARCH_KEYS.set(c.id, (c.name + " " + c.anime + " " + c.move).toLowerCase());
  }
})();

function charById(id) { return CHAR_BY_ID.get(id); }
function charsByRarity(r) { return RARITY_POOLS[r] || []; }
function charSearchKey(c) { return CHAR_SEARCH_KEYS.get(c.id) || ""; }
function rollCharacter() {
  var roll = Math.random() * RARITY_TOTAL, picked = "Common", i;
  for (i = 0; i < RARITY_ROLL.length; i++) {
    if (roll <= RARITY_ROLL[i][0]) { picked = RARITY_ROLL[i][1]; break; }
  }
  var pool = RARITY_POOLS[picked];
  return pool[Math.floor(Math.random() * pool.length)];
}
