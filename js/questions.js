// PICIT! — question bank. The Malaysian categories are in questions-my.js, extra world and fun ones in questions-world.js.
// See cat.js for the format.
import { C } from './cat.js?v=4';
import { MY } from './questions-my.js?v=4';
import { WORLD } from './questions-world.js?v=4';
import { SANTAI } from './questions-santai.js?v=4';

const BASE = [
C('makan', 'Makan', 'my', 'Malaysian food', 'Nasi, laksa, kuih and drinks from every state. Never play this one hungry.', `
Rice cooked in coconut milk, served with sambal, egg and anchovies.|Nasi lemak
The milk tea that is "pulled" from cup to cup.|Teh tarik
The folded pancake apam balik is filled with sugar, corn and which crushed nut?|Peanuts
What do you call durian that has been fermented into a paste?|Tempoyak
Which rice dish from Kelantan is famous for being blue?|Nasi kerabu
Keropok lekor is the signature snack of which state?|Terengganu
You order "teh o kosong". Which two things are left out?|Milk and sugar
Umai, a raw fish dish with lime and onion, comes from which state?|Sarawak
Which TV chef called Sarawak laksa the "breakfast of the gods"?|Anthony Bourdain
Which flower gives nasi kerabu its natural blue colour?|Butterfly pea (bunga telang)`),
C('cuti', 'Jalan-Jalan', 'my', 'Places in Malaysia', 'Islands, mountains, cities and parks all over Malaysia.', `
Which city are the Petronas Twin Towers in?|Kuala Lumpur
Which island has a giant eagle statue at Dataran Lang?|Langkawi
What is the highest mountain in Malaysia?|Mount Kinabalu
George Town is the capital of which state?|Penang
Which state are the Cameron Highlands in?|Pahang
The giant golden statue at Batu Caves shows which Hindu god?|Murugan
What is the state capital of Perlis?|Kangar
Which state capital has a name that sounds like the Malay word for cat?|Kuching
Which national park in Sarawak has the giant cave hall called the Sarawak Chamber?|Gunung Mulu
Two Malaysian cities became one UNESCO World Heritage Site in 2008. Name both.|Melaka and George Town`),
C('capital', 'Capitals', 'world', 'Name the capital city', 'The host says a country, you say its capital city.', `
What is the capital of Japan?|Tokyo
What is the capital of Thailand?|Bangkok
What is the capital of Vietnam?|Hanoi
What is the capital of Egypt?|Cairo
What is the capital of Australia?|Canberra
What is the capital of Turkey?|Ankara
What is the capital of Canada?|Ottawa
What is the capital of New Zealand?|Wellington
What is the capital of Morocco?|Rabat
What is the capital of Mongolia?|Ulaanbaatar`),
C('body', 'Body Parts', 'world', 'You own one of these', 'Bones, organs and other parts you carry around all day.', `
Which organ pumps your blood?|The heart
What is the largest organ of the human body?|The skin
How many chambers does the human heart have?|Four
Which vitamin does your skin make in sunlight?|Vitamin D
How many bones does an adult have?|206
What is the coloured part of your eye called?|The iris
What is the longest bone in the body?|The femur (thigh bone)
Which organ makes insulin?|The pancreas
What is the medical name for the kneecap?|Patella
The smallest bone in your body is in your ear. What is it called?|The stapes (stirrup)`),
C('animal', 'Wild Life', 'world', 'Animals', 'Wild animals, big and small, from Africa to our own forests.', `
What is the tallest animal in the world?|Giraffe
How many legs does a spider have?|Eight
What is the fastest animal on land?|Cheetah
Which is the only mammal that can truly fly?|The bat
What do you call a group of lions?|A pride
How many hearts does an octopus have?|Three
Which mammal lays eggs and has a bill like a duck?|Platypus
What is the largest living lizard?|Komodo dragon
Wild orang utans live on only two islands. Name both.|Borneo and Sumatra
Which bird is the state emblem of Sarawak?|Rhinoceros hornbill`),
C('movie', 'Movie Night', 'fun', 'Films', 'Hollywood hits, animation and a little P. Ramlee.', `
Jack and Rose fall in love on which ship?|Titanic
What is the name of the cowboy in Toy Story?|Woody
What kind of fish is Nemo?|Clownfish
What is the name of Harry Potter's school?|Hogwarts
Which Korean film won Best Picture at the Oscars in 2020?|Parasite
Who directed both Jaws and Jurassic Park?|Steven Spielberg
In The Matrix, which colour pill does Neo swallow?|Red
Which 1957 P. Ramlee comedy follows three unmarried friends?|Bujang Lapok
Michelle Yeoh won her Oscar for which film?|Everything Everywhere All at Once
What was Disney's first full-length animated film, from 1937?|Snow White and the Seven Dwarfs`),
C('music', 'Turn It Up', 'fun', 'Music', 'Singers, bands and instruments from many countries.', `
Who sang Thriller and Billie Jean?|Michael Jackson
How many strings does a standard guitar have?|Six
Which country is BTS from?|South Korea
Who sang Shape of You?|Ed Sheeran
Freddie Mercury was the singer of which band?|Queen
Which Malaysian star sang Cindai?|Siti Nurhaliza
How many keys does a full-size piano have?|88
Which English city did The Beatles come from?|Liverpool
Which composer kept writing symphonies after going deaf?|Beethoven
In sheet music, what does "forte" tell you to do?|Play loudly`),
C('ball', 'Bola', 'fun', 'Football', 'World Cup, clubs, legends and Harimau Malaya.', `
How many players from one team are on the pitch at kick-off?|Eleven
Which country is Lionel Messi from?|Argentina
Which country hosted the 2022 World Cup?|Qatar
Which English club is called the Red Devils?|Manchester United
What is the nickname of Malaysia's national team?|Harimau Malaya
Which country won five World Cups between 1958 and 2002?|Brazil
What does JDT stand for?|Johor Darul Ta'zim
Who scored the "Hand of God" goal in 1986?|Diego Maradona
Which country won the very first World Cup, in 1930?|Uruguay
Which Malaysian striker was nicknamed Supermokh?|Mokhtar Dahari`),
C('space', 'Outer Space', 'world', 'Look up', 'Planets, moons and the people who went up there.', `
Which star is closest to Earth?|The Sun
Which planet is called the Red Planet?|Mars
What is the largest planet in our solar system?|Jupiter
Who was the first person to walk on the Moon?|Neil Armstrong
Which planet is closest to the Sun?|Mercury
Which planet is the hottest?|Venus
Who was the first Malaysian in space?|Sheikh Muszaphar Shukor
Which planet spins tipped over on its side?|Uranus
Who was the first human in space?|Yuri Gagarin
What is the name of Saturn's largest moon?|Titan`),
C('tech', 'Loading...', 'world', 'Apps and gadgets', 'Phones, apps, companies and what all those letters mean.', `
Which company makes the iPhone?|Apple
What does WWW stand for?|World Wide Web
What is Twitter called now?|X
Which company owns both Instagram and WhatsApp?|Meta
Which ride app started in Malaysia as MyTeksi?|Grab
Who founded Microsoft together with Paul Allen?|Bill Gates
How many bits are in a byte?|Eight
What does USB stand for?|Universal Serial Bus
What does PDF stand for?|Portable Document Format
Bluetooth is named after a king of which country?|Denmark`),
C('toon', 'Kartun', 'fun', 'Cartoons and anime', 'From Upin & Ipin to Doraemon. Childhood counts as studying.', `
Which fruit does SpongeBob live in?|A pineapple
Upin and Ipin are what to each other?|Twin brothers
What is Doraemon's favourite food?|Dorayaki
What type of Pokemon is Pikachu?|Electric
What do Upin and Ipin call their grandmother?|Opah
What is the name of BoBoiBoy's round robot friend?|Ochobot
Which town do the Simpsons live in?|Springfield
What is the name of Upin and Ipin's village?|Kampung Durian Runtuh
Which cartoonist created Kampung Boy?|Lat
Scooby is short for what?|Scoobert`),
C('history', 'Dulu-Dulu', 'world', 'History', 'Big moments from Malaysia and the rest of the world.', `
In which year did Malaya become independent?|1957
Which country built the pyramids of Giza?|Egypt
Who was Malaysia's first Prime Minister?|Tunku Abdul Rahman
In which year was Malaysia formed?|1963
Who founded the Melaka Sultanate?|Parameswara
Which city was split by a wall until 1989?|Berlin
Which European country captured Melaka in 1511?|Portugal
Genghis Khan founded which empire?|The Mongol Empire
Which queen of Egypt loved both Julius Caesar and Mark Antony?|Cleopatra
The 1824 treaty that divided this region was between Britain and which country?|The Netherlands`),
C('record', 'Record Breakers', 'world', 'Biggest, tallest, deepest', 'The largest, highest, deepest and tallest things on Earth.', `
What is the largest ocean?|The Pacific
What is the largest country by area?|Russia
What is the highest mountain above sea level?|Mount Everest
Which skyscraper in Dubai is over 800 metres tall?|Burj Khalifa
What is the smallest country in the world?|Vatican City
What is the largest hot desert in the world?|The Sahara
Which KL skyscraper overtook the Twin Towers as Malaysia's tallest?|Merdeka 118
What is the largest island in the world?|Greenland
Where is the deepest point in the ocean?|The Mariana Trench
Which plant grows the biggest single flower in the world?|Rafflesia`),
C('brand', 'Brand New', 'fun', 'Logos and companies', 'Logos, slogans and where famous companies come from.', `
Which brand has a swoosh for a logo?|Nike
Which restaurant has golden arches?|McDonald's
What was Malaysia's first national car company?|Proton
Which country is IKEA from?|Sweden
Finish the AirAsia slogan: "Now everyone can..."|Fly
Which car brand has a three-pointed star?|Mercedes-Benz
What was the name of Proton's first car?|Saga
Which country is LEGO from?|Denmark
Adidas is named after its founder. Who was he?|Adi (Adolf) Dassler
Nintendo started in 1889. What did it make?|Playing cards`),
C('game', 'Press Start', 'fun', 'Video games', 'Consoles, phone games and classics from the arcade.', `
Which plumber wears a red cap?|Mario
In which game do you mine blocks and hide from Creepers?|Minecraft
Which yellow character eats dots in a maze?|Pac-Man
What animal is Sonic?|A hedgehog
In Among Us, what is the killer called?|The Impostor
What does MLBB stand for?|Mobile Legends: Bang Bang
Which falling-blocks game was made in the Soviet Union?|Tetris
What does PUBG stand for?|PlayerUnknown's Battlegrounds
What is the hero of The Legend of Zelda called?|Link
Mario first appeared in which 1981 arcade game?|Donkey Kong`),
C('pepatah', 'Peribahasa', 'my', 'Finish the Malay proverb', 'The host reads the start of a Malay proverb. You finish it.', `
Sikit-sikit, lama-lama jadi...|Bukit
Bagai aur dengan...|Tebing
Sudah jatuh, ditimpa...|Tangga
Bagai kacang lupakan...|Kulit
Harapkan pagar, pagar makan...|Padi
Melentur buluh biarlah dari...|Rebungnya
Kerana nila setitik, rosak susu...|Sebelanga
Seperti ketam mengajar anaknya berjalan...|Lurus (betul)
Masuk kandang kambing mengembek, masuk kandang kerbau...|Menguak
Yang dikejar tak dapat, yang dikendong...|Berciciran`),
C('letterp', 'Starts With P', 'fun', 'Every answer starts with P', 'You get a clue. The answer always begins with the letter P.', `
A black and white bird that swims but can't fly.|Penguin
A round Italian dish with cheese on top.|Pizza
The capital of France.|Paris
The money used in the United Kingdom.|Pound
A shape with five sides.|Pentagon
The person who prepares your medicine.|Pharmacist
The country whose capital is Lima.|Peru
A strong fear of one particular thing.|Phobia
A word that reads the same backwards.|Palindrome
The element with the symbol K.|Potassium`),
C('first', 'Which Came First', 'fun', 'Two choices, one try, no steals', 'Two things, one is older. Say which. One try only, nobody can steal.', `
The telephone or the television?|The telephone
Facebook or TikTok?|Facebook
Proton or Perodua?|Proton
PlayStation or Xbox?|PlayStation
WhatsApp or Instagram?|WhatsApp (2009, Instagram 2010)
KL Tower or the Petronas Twin Towers?|KL Tower
YouTube or Gmail?|Gmail (2004, YouTube 2005)
The Eiffel Tower or the Statue of Liberty?|The Statue of Liberty (1886, Eiffel 1889)
Nintendo or the Ford Motor Company?|Nintendo (1889, Ford 1903)
Oxford University or the Aztec city of Tenochtitlan?|Oxford (by more than 200 years)`, true),
C('maths', 'Kira-Kira', 'fun', 'Maths in your head', 'Sums without a calculator. Fingers are allowed.', `
7 times 8|56
Half of 130|65
12 times 12|144
15 percent of 200|30
How many minutes are in three and a half hours?|210
The square root of 169|13
17 times 6|102
You pay RM50 for three teh tarik at RM2.40 each. How much change?|RM42.80
What is the next prime number after 31?|37
2 multiplied by itself ten times (2 to the power of 10)|1024`),
C('hero', 'Heroes', 'fun', 'Capes and masks', 'Marvel, DC and one Malaysian hero.', `
Bruce Wayne is which superhero?|Batman
What is Spider-Man's real name?|Peter Parker
What is Iron Man's real name?|Tony Stark
Which planet does Superman come from?|Krypton
Black Panther is the king of which country?|Wakanda
What is the name of Batman's butler?|Alfred
What is Thor's hammer called?|Mjolnir
Captain America's shield is made with which metal?|Vibranium
What metal covers Wolverine's claws?|Adamantium
The Malaysian hero Keluang Man is based on which animal?|A fruit bat (flying fox)`),
];

export const GROUPS = { my: 'Malaysia', world: 'World', fun: 'Fun' };
export const CATS = [...SANTAI, ...BASE, ...MY, ...WORLD].sort((a, b) => Object.keys(GROUPS).indexOf(a.group) - Object.keys(GROUPS).indexOf(b.group));
export const catById = (id) => CATS.find((c) => c.id === id);

// Agak-agak: everyone types a number, the closest wins.
export const NUMBERS = [
['How many steps do you climb to reach Batu Caves?', 272, 'steps'],
['How tall are the Petronas Twin Towers, in metres?', 452, 'm'],
['How high is Mount Kinabalu, in metres?', 4095, 'm'],
['How tall is KL Tower, in metres?', 421, 'm'],
['How tall is the Burj Khalifa, in metres?', 828, 'm'],
['In which year did the first iPhone go on sale?', 2007, ''],
['In which year did the Titanic sink?', 1912, ''],
['In which year was the first Proton Saga launched?', 1985, ''],
['How many countries are members of the United Nations?', 193, 'countries'],
['How many days does Mercury take to go around the Sun?', 88, 'days'],
['How many elements are in the periodic table?', 118, 'elements'],
['How far is the Moon from Earth on average, in kilometres?', 384400, 'km'],
['How long is the Great Wall of China in total, in kilometres?', 21196, 'km'],
['How tall is the Eiffel Tower including its antennas, in metres?', 330, 'm'],
['How many seconds does sunlight take to reach Earth?', 499, 'seconds'],
['In which year was YouTube started?', 2005, ''],
['How high is Mount Everest, in metres?', 8849, 'm'],
['In which year did the first man walk on the Moon?', 1969, ''],
['How many minutes are there in one week?', 10080, 'minutes'],
['How many dots are there on a full double-six domino set of 28 tiles?', 168, 'dots'],
['In which year did Kuala Lumpur officially become a city?', 1972, ''],
['How tall is Merdeka 118, in metres?', 679, 'm'],
['How high is Gunung Tahan, the highest mountain in Peninsular Malaysia, in metres?', 2187, 'm'],
['How long is the Rajang River, in kilometres?', 565, 'km'],
['In which year did the first Upin & Ipin episode come out?', 2007, ''],
['In which year did KLIA open?', 1998, ''],
['In which year did Malaysia win the Thomas Cup for the first time as Malaya?', 1949, ''],
['How many weeks in total was Lee Chong Wei world number one?', 349, 'weeks'],
['How old was Tun Mahathir when he became Prime Minister again in 2018?', 92, 'years'],
['In which year did the first Malaysian go to space?', 2007, ''],
['How many floors does each Petronas Twin Tower have above ground?', 88, 'floors'],
['In which year did Penang Bridge open?', 1985, ''],
['In which year did the first Myvi come out?', 2005, ''],
['In which year did TV3 start?', 1984, ''],
['In which year did Astro start?', 1996, ''],
['How many islands does Langkawi have, by the usual count?', 99, 'islands'],
['In which year did the first McDonald\'s in Malaysia open?', 1982, ''],
['In which year did Grab start, as MyTeksi?', 2012, ''],
['How many seats are there in the Dewan Rakyat?', 222, 'seats'],
['In which year was Siti Nurhaliza born?', 1979, ''],
['How long is the second Penang bridge, in kilometres?', 24, 'km'],
].map(([q, a, unit], i) => ({ id: 'n' + i, q, a, unit }));

// The last question: everyone bets on the category, then writes an answer.
export const FINALS = [
['Malaysia', 'One state, one royal nickname.', 'Which Malaysian state is also called Darul Khusus?|Negeri Sembilan'],
['Flags', 'Every flag in the world, and one that is different.', 'Which is the only country whose flag is not a rectangle or a square?|Nepal'],
['Geography', 'Think of the whole map.', 'Which is the only continent that lies in all four hemispheres?|Africa'],
['Money', 'What was in your grandparents\' wallet.', 'Before it was called ringgit, what was Malaysia\'s money called?|Dollar (Malaysian or Malayan dollar)'],
['Science', 'Metals and temperature.', 'Which is the only metal that is liquid at room temperature and used in old thermometers?|Mercury'],
['The Human Body', 'Look closely. Very closely.', 'Which part of the eye has no blood supply and takes oxygen straight from the air?|The cornea'],
['Language', 'Words that travelled.', 'The English word "amok" was borrowed from which language?|Malay'],
['Space', 'Planets behaving strangely.', 'On which planet is one day longer than one year?|Venus'],
['Inventions', 'A happy accident in a laboratory.', 'Which medicine did Alexander Fleming discover by accident in 1928?|Penicillin'],
['Food', 'Worth more than gold, almost.', 'Which spice, picked by hand from a purple flower, is the most expensive in the world?|Saffron'],
['Sport', 'A Malaysian legend on court.', 'Which Malaysian badminton player won three Olympic silver medals in singles?|Lee Chong Wei'],
['Animals', 'Australia, of course.', 'Which Australian animal has fingerprints that look almost exactly like a human\'s?|The koala'],
['Oceans', 'Water between two shores.', 'Which strait separates Peninsular Malaysia from Sumatra?|The Strait of Malacca'],
['Books', 'Crime and clever people.', 'Which detective lives at 221B Baker Street?|Sherlock Holmes'],
['Africa', 'Look at the map again.', 'Which African country is completely surrounded by South Africa?|Lesotho'],
['Merdeka', 'The day it all began.', 'In which city did Tunku Abdul Rahman announce the date of independence, in February 1956?|Melaka'],
['Malaysian Rulers', 'Kings, sultans and one special title.', 'Which state was the first Yang di-Pertuan Agong from?|Negeri Sembilan'],
['Malaysian Islands', 'Sun, sand and geography.', 'Labuan lies off the coast of which state?|Sabah'],
['Malaysian Sport', 'One night in Rio.', 'Which country beat Malaysia\'s Goh V Shem and Tan Wee Kiong in the 2016 Olympic men\'s doubles final?|China'],
['Malaysian Nature', 'A cave with a record.', 'Which national park in Sarawak has Deer Cave, one of the biggest cave passages in the world?|Gunung Mulu'],
['Malay Words', 'Borrowed by the whole world.', 'Which ape has an English name that means "person of the forest" in Malay?|Orang utan'],
['Malaysian Cities', 'Named after a tree.', 'Which state capital shares its name with a tree whose poisonous sap was used on blowpipe darts?|Ipoh'],
['Kedai Kopi', 'Beans and geography.', 'Which type of coffee bean, rare elsewhere, is grown the most in Malaysia?|Liberica'],
['Nasi Lemak', 'The smell in the morning.', 'Which leaf is cooked with the rice to make nasi lemak smell so good?|Pandan'],
['Adik-Beradik', 'The most famous twins in the country.', 'Who is older, Upin or Ipin?|Upin'],
['Penyanyi', 'A nickname from her fans.', 'Which singer do Malaysians call "Tok Ti"?|Siti Nurhaliza'],
['Dalam Dompet', 'Look at your money. No, not now.', 'Which bird is on the back of the RM5 note?|The rhinoceros hornbill (burung kenyalang)'],
['Raja Buah', 'The smell of money.', 'The town of Raub is famous for Musang King durians. Which state is it in?|Pahang'],
['Rumah Kampung', 'How our grandparents built.', 'What do traditional kampung houses stand on, to stay dry and cool?|Stilts (tiang)'],
['Lebuh Raya', 'You have seen it a thousand times.', 'What is the background colour of the big direction signs on Malaysian expressways?|Green'],
].map(([cat, about, l], i) => { const [q, a] = l.split('|'); return { id: 'f' + i, cat, about, q, a }; });
