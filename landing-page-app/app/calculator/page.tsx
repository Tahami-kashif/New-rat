"use client";

import { useState } from "react";

export const metadata = {
  title: "Scientific Calculator",
  description: "A full‑featured scientific calculator built with Next.js",
};

/**
 * Simple scientific calculator.
 * Supports basic arithmetic and common math functions.
 * Functions: sin, cos, tan, asin, acos, atan, log (base 10), ln, sqrt, abs, exp, pow, pi, e
 * Use ^ for exponentiation (converted to **).
 */
export default function CalculatorPage() {
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState<string | null>(null);

  // Replace user‑friendly symbols with JavaScript equivalents
  const preprocess = (expr: string) => {
    let processed = expr
      .replace(/π/g, "Math.PI")
      .replace(/e/g, "Math.E")
      .replace(/\^/g, "**") // exponent
      .replace(/\b(sin|cos|tan|asin|acos|atan|log|ln|sqrt|abs|exp|pow)\b/g, "Math.$1");
    return processed;
  };

  const evaluate = (expr: string) => {
    try {
      const code = preprocess(expr);
      // eslint-disable-next-line no-new-func
      const fn = new Function(`"use strict";return (${code})`);
      const res = fn();
      // Limit to 12 decimal places to avoid long floats
      if (typeof res === "number" && !Number.isInteger(res)) {
        return res.toFixed(12).replace(/\.?(0)+$/g, "");
      }
      return res?.toString() ?? "";
    } catch (e) {
      return "Error";
    }
  };

  const handleCalculate = () => {
    const trimmed = expression.trim();
    if (trimmed) {
      const res = evaluate(trimmed);
      setResult(res);
    }
  };

  const addToExpression = (value: string) => {
    setExpression((prev) => prev + value);
  };

  const clearExpression = () => {
    setExpression("");
    setResult(null);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleCalculate();
    }
  };

  const buttonClass = "bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 rounded transition";

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center p-8">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">Scientific Calculator</h1>
      <div className="w-full max-w-md space-y-4">
        <input
          type="text"
          placeholder="e.g., sin(π/2) + log(100)"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          onKeyPress={handleKeyPress}
          className="w-full p-3 border rounded text-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="grid grid-cols-4 gap-2">
          {/* Numbers */}
          {["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "^", "+"].map((val) => (
            <button key={val} onClick={() => addToExpression(val)} className={buttonClass}>
              {val}
            </button>
          ))}
          {/* Functions */}
          {[
            "sin(",
            "cos(",
            "tan(",
            "log(",
            "ln(",
            "sqrt(",
            "abs(",
            "exp(",
            "pow(",
            "π",
            "e",
          ].map((fn) => (
            <button key={fn} onClick={() => addToExpression(fn)} className={buttonClass}>
              {fn}
            </button>
          ))}
          <button onClick={clearExpression} className="col-span-2 bg-red-500 hover:bg-red-600 text-white font-medium py-2 rounded transition">
            C
          </button>
          <button onClick={handleCalculate} className="col-span-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 rounded transition">
            =
          </button>
        </div>
        {result !== null && (
          <div className="p-4 bg-white rounded shadow mt-4">
            <p className="text-xl font-semibold">Result: {result}</p>
          </div>
        )}
      </div>
    </main>
  );
}
