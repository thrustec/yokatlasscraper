import type { ReactNode } from 'react';
import { Ikon, type IkonAdi } from './Ikon';

/** Sayı kutucuğu: simge, büyük sayı ve altında kısa açıklama. */
export function Kutucuk({ ikon, deger, etiket, not }: { ikon: IkonAdi; deger: ReactNode; etiket: string; not?: ReactNode }) {
  return (
    <div className="kutucuk">
      <span className="kutucuk-ikon">
        <Ikon ad={ikon} />
      </span>
      <b className="num">{deger}</b>
      <span>{etiket}</span>
      {not && <small>{not}</small>}
    </div>
  );
}
