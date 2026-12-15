'use client';

import { useState } from 'react';

/** 숫자 입력 칸. 입력 중에는 사용자가 친 글자를 그대로 두고(비우기·"-" 입력 허용), 칸을 벗어나면 상태값으로 맞춘다. */
export default function PctInput({
  value,
  onValue,
  step,
  scale = 100,
}: {
  value: number;
  onValue: (v: number) => void;
  step: string;
  scale?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      type="number"
      step={step}
      value={text ?? String(+(value * scale).toFixed(2))}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onValue(v / scale);
      }}
      onBlur={() => setText(null)}
    />
  );
}
