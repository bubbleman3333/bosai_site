/** 「例を入れる」で読み込む架空の住所録（実在の人・会社ではありません） */
import { emptyContact, type Contact, type Sender } from './types.ts';

export function sampleContacts(): Contact[] {
  return [
    emptyContact({ name: '山田 太郎', kana: 'やまだ たろう', joint: [{ name: '花子', honorific: '様' }], zip: '102-0082', addr1: '東京都千代田区一番町12-3', addr2: '一番町ハイツ301', group: '親戚' }),
    emptyContact({ name: '佐藤 一郎', kana: 'さとう いちろう', zip: '530-0001', addr1: '大阪府大阪市北区梅田1-2-34', addr2: '', group: '友人' }),
    emptyContact({ name: '鈴木 美咲', kana: 'すずき みさき', zip: '460-0008', addr1: '愛知県名古屋市中区栄3-15-27', addr2: 'サンライズ栄 1205号室', group: '友人' }),
    emptyContact({ name: '高橋 健', kana: 'たかはし けん', company: '株式会社みどり商事', dept: '営業部', title: '部長', zip: '810-0001', addr1: '福岡県福岡市中央区天神2-8-41', addr2: 'みどりビル5F', group: '取引先' }),
    emptyContact({ name: '', company: 'あおば工務店', dept: '総務課', honorific: '御中', zip: '980-0021', addr1: '宮城県仙台市青葉区中央4-6-1', group: '取引先' }),
    emptyContact({ name: '田中 和子', kana: 'たなか かずこ', honorific: '先生', zip: '060-0042', addr1: '北海道札幌市中央区大通西10-4', addr2: '', group: '恩師' }),
    emptyContact({ name: '伊藤 誠', kana: 'いとう まこと', joint: [{ name: '由美', honorific: '様' }, { name: '翔太', honorific: 'くん' }], zip: '730-0011', addr1: '広島県広島市中区基町6-78', group: '親戚' }),
    emptyContact({ name: '渡辺 さくら', kana: 'わたなべ さくら', zip: '900-0015', addr1: '沖縄県那覇市久茂地1-1-1', addr2: 'くもじコーポ202', group: '友人' }),
  ];
}

export const sampleSender = (): Sender => ({ name: '小林 健一', joint: '陽子', company: '', zip: '150-0001', addr1: '東京都渋谷区神宮前5-6-7', addr2: 'グリーンテラス101', tel: '03-0000-0000', email: '' });

/** 「例を入れる」の CSV（Excel から書き出した形。見出しつき） */
export const SAMPLE_CSV = `姓,名,郵便番号,都道府県,市区町村,番地,建物名,会社名,敬称,連名,グループ
山田,太郎,1020082,東京都,千代田区,一番町12-3,一番町ハイツ301,,様,花子,親戚
佐藤,一郎,530-0001,大阪府,大阪市北区,梅田1-2-34,,,様,,友人
`;
