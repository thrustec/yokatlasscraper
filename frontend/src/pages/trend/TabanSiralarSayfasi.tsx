import { SiteBasligi } from '../../components/SiteBasligi';
import { TrendPanosu } from '../panel/TrendPanosu';

/**
 * /taban-siralar — dört yılın taban sırası ve kontenjanı. Herkese açık (merve, 29 Kasım: bu veri YÖK Atlas'ta
 * zaten açık). Eskiden girişli paneldeydi; /panel/trend buraya yönlenir.
 */
export function TabanSiralarSayfasi() {
  return (
    <>
      <SiteBasligi />
      <main className="sayfa panel-icerik">
        <TrendPanosu />
      </main>
    </>
  );
}
