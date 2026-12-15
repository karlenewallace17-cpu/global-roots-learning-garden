import { useCallback } from "react";
import axios from "axios";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const errMsg = (e) => {
  const d = e?.response?.data?.detail;
  if (Array.isArray(d)) return d.map((x) => x.msg).join("; ");
  return d || e?.message || "Something went wrong";
};

export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async (method, path, data, { quiet = false } = {}) => {
      try {
        const token = await getToken();
        const res = await axios({ method, url: `${API}${path}`, data, headers: { Authorization: `Bearer ${token}` } });
        return res.data;
      } catch (e) {
        if (!quiet) toast.error(errMsg(e));
        throw e;
      }
    },
    [getToken],
  );
}

export const digitRoot = (n) => {
  const v = Math.abs(Math.trunc(n));
  if (v === 0) return 0;
  return v % 9 === 0 ? 9 : v % 9;
};

export const digitChain = (n) => {
  let v = Math.abs(Math.trunc(n));
  const parts = [];
  while (v > 9) {
    const digits = String(v).split("").map(Number);
    const s = digits.reduce((a, b) => a + b, 0);
    parts.push(`${digits.join("+")} = ${s}`);
    v = s;
  }
  return parts.length ? parts.join(" → ") : String(v);
};

export function beejank(operation, operands, answer) {
  const roots = operands.map(digitRoot);
  let combined;
  let combinedLabel;
  if (operation === "add") {
    combined = roots.reduce((a, b) => a + b, 0);
    combinedLabel = roots.join(" + ");
  } else if (operation === "sub") {
    combined = roots.slice(1).reduce((a, b) => a - b, roots[0]);
    combinedLabel = roots.join(" − ");
    combined = ((combined % 9) + 9) % 9 || 9;
  } else {
    combined = roots.reduce((a, b) => a * b, 1);
    combinedLabel = roots.join(" × ");
  }
  const left = digitRoot(combined);
  const right = digitRoot(answer);
  return { roots, combined, combinedLabel, left, right, match: left === right };
}

export const SUBJECTS = { math: "Math G&T", ela: "ELA G&T" };
export const termOf = (w) => Math.floor((w - 1) / 12) + 1;
export const weeksOf = (t) => Array.from({ length: 12 }, (_, i) => (t - 1) * 12 + i + 1);
