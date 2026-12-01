/**
 * パスフレーズ用の単語リスト（このアプリのために自作。身近でやさしい言葉だけを選んだ）。
 * ローマ字はヘボン式・長音なし・小文字。英単語は 3〜7 文字の基本語。
 * 重複は読み込み時に取り除き、テストで件数（エントロピーの計算に使う）を確かめる。
 */

const ROMAJI_RAW = `
aisu akari akibare amado amagasa amaguri aozora arashi asagao asahi asari ashita atama awayuki
banana basho beni benkyou biwa boushi budou buta byouin
chawan chikara chikyuu chizu chocho chuusha
daikon daidokoro dango denki denwa doa dobutsu donguri
ebi eda ehon eiga eki enpitsu ensoku
fune fuku fukurou fude fuji fumikiri furo fusen futon fuyu
gakkou gama genki gin ginkou gohan goma gyuunyuu
hachi hagaki haiku hako hana hanabi harappa haru hashi hata hatake hayashi heso hikari hikouki hiru hitsuji hon hoshi hotaru
ichigo ido ie ika ike inaka inu ishi isu ito iwashi
jaguchi jikan jinja jitensha juku
kabe kaban kabin kagami kagi kaidan kaki kame kami kaminari kamome kani kanji kappa karasu kasa kase katana kawa kaze kemuri ki kiiro kinoko kippu kirin kitsune kodomo koinobori koma kome komugi koori kotori kuma kumo kuri kuruma kusa kutsu kyabetsu kyuuri
mado makura mame manga matsuri mayu megane meron michi midori mikan mimi minato miso mizu mochi momiji momo mori mugi mushi
nabe naka nami nashi natsu negi neko nezumi niji niwa nori nuno
obake ocha odori ofuro ogawa okashi omocha onigiri onsen oyatsu
pan panda piano pinku
raamen rajio ringo risu roba rousoku ruri
sakana sakura sanpo saru sato semi sensei shika shima shio shiro sora suika suisha sumi suna suzume
tabi taiko taiyou takara tako tamago tanpopo tanuki tatami tebukuro tegami tenki tera tetsu tokei tomato tonbo tori tosho tsuki tsukue tsuru tsuyu
uchiwa udon uguisu uma umi unagi usagi ushi uta
wani warabi wasabi
yagi yakan yama yane yasai yoru yuki yume yuri
zaru zou zubon
akai aoi kiiroi shiroi kuroi ookii chiisai nagai atsui samui tanoshii oishii yasashii hayai
`;

const ENGLISH_RAW = `
able acorn actor adult again agent alarm album alien alley amber angle ankle apple apron arrow artist atlas autumn avenue award
bacon badge baker bamboo banana band basket beach beard bell bench berry bike bird blanket blue board boat bonus book boots bottle bowl brave bread brick bridge bright brook brush bubble bucket bunny butter button
cabin cable cactus cake camel camera candle canoe canyon carpet carrot castle cattle cereal chair chalk cheese cherry chess chicken cloud clover coast cocoa coffee comet cookie copper coral corner cotton couch crayon cream crown crystal cupcake curtain cycle
daisy dance desert desk diary dinner dolphin donkey door dragon drawer dream drum duck dune
eagle earth easel echo elbow empty engine envelope eraser evening
fabric falcon farm feather fence fern field finger flag flame flower flute focus forest fossil fox frame friend frog fruit funny
galaxy garden garlic gentle giant ginger glove goat gold grape grass gravel green guitar
habit hammer happy harbor harp hazel heart hedge helmet hero hill hippo honey hope horse hotel humble
igloo indigo insect island ivory
jacket jaguar jelly jewel jigsaw joke journal juice jungle
kayak kettle kite kitten koala
ladder lake lamp lantern laptop lava lemon letter lily lime lion lizard llama lobby lobster locket lotus lucky lunch
magnet mango maple marble meadow melon mellow metal mint mirror mitten monkey moon morning moss motor mountain muffin music
napkin nectar needle nest night noodle north number nutmeg
oasis ocean olive onion orange orbit orchid otter owl
paddle paint palace panda paper parrot pasta peach peanut pebble pencil pepper piano picnic pillow pilot pine planet plum pocket poem pond potato puzzle
quail quiet quilt
rabbit radio rain raisin raven ribbon river robin robot rocket roof rose ruby
saddle sailor salad salmon sand scarf school seal season shadow shell shore silver sketch sky slope smile snail snow socks sofa spark spoon spring square star stone storm sugar summer sunny swan
table tablet teapot tiger timber toast tomato topaz tower train travel tree tulip tunnel turtle
umbrella unicorn uncle unit
valley velvet violet violin voyage
wagon walnut water wave whale wheat willow window winter wizard wolf wonder wood
yacht yellow yogurt
zebra zero zipper
`;

const clean = (raw: string) => Array.from(new Set(raw.split(/\s+/).filter((w) => /^[a-z]{2,10}$/.test(w))));

export const ROMAJI_WORDS: readonly string[] = clean(ROMAJI_RAW);
export const ENGLISH_WORDS: readonly string[] = clean(ENGLISH_RAW);

export type WordList = 'romaji' | 'english' | 'mix';
export function wordList(kind: WordList): readonly string[] {
  if (kind === 'romaji') return ROMAJI_WORDS;
  if (kind === 'english') return ENGLISH_WORDS;
  return Array.from(new Set([...ROMAJI_WORDS, ...ENGLISH_WORDS]));
}
