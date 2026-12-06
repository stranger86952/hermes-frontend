// File: src/lib/zipcode.ts
import { useRef } from "react";

/**
 * 郵便番号入力を数字のみに制限し、123-4567 形式に整形する。
 * ひらがな等の文字は入力時点で取り除かれる。
 */
export function normalizeZipcodeInput(value: string): string {
  const digits = value.replace(/[^0-9]/g, "").slice(0, 7);
  if (digits.length <= 3) {
    return digits;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

/**
 * zipcloud (郵便番号検索API) で住所文字列を取得する。失敗時は null。
 * https://zipcloud.ibsnet.co.jp/api/search?zipcode=1000001
 */
export async function lookupAddressByZipcode(
  zipcode: string,
): Promise<string | null> {
  const digits = zipcode.replace(/[^0-9]/g, "");
  if (digits.length !== 7) {
    return null;
  }
  try {
    const res = await fetch(
      `https://zipcloud.ibsnet.co.jp/api/search?zipcode=${digits}`,
    );
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      results?: Array<{ address1?: string; address2?: string; address3?: string }> | null;
    };
    const r = data.results?.[0];
    if (!r) {
      return null;
    }
    const address = `${r.address1 ?? ""}${r.address2 ?? ""}${r.address3 ?? ""}`;
    return address || null;
  } catch {
    return null;
  }
}

interface ZipcodeAutofillOptions {
  setPostalCode: (value: string) => void;
  address: string;
  setAddress: (value: string) => void;
}

/**
 * 郵便番号 onChange ハンドラを返すフック。
 * 7桁そろったら住所を検索し、住所欄が空 or 前回の自動入力のままのときだけ
 * 自動入力する (手入力した住所は上書きしない)。
 */
export function useZipcodeAutofill({
  setPostalCode,
  address,
  setAddress,
}: ZipcodeAutofillOptions) {
  const lastAutoRef = useRef("");
  const addressRef = useRef(address);
  addressRef.current = address;

  return (rawValue: string) => {
    const normalized = normalizeZipcodeInput(rawValue);
    setPostalCode(normalized);
    if (normalized.replace(/[^0-9]/g, "").length !== 7) {
      return;
    }
    void lookupAddressByZipcode(normalized).then((found) => {
      if (!found) {
        return;
      }
      const current = addressRef.current;
      if (current === "" || current === lastAutoRef.current) {
        lastAutoRef.current = found;
        setAddress(found);
      }
    });
  };
}
