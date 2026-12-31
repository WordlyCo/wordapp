import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { Txt } from "./Txt";

const DURATION = 700;

/** A number that runs up to its new value. */
export const CountUp: React.FC<
  { value: number } & Omit<React.ComponentProps<typeof Txt>, "children">
> = ({ value, ...props }) => {
  const still = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (still || start === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const began = Date.now();
    let frame = requestAnimationFrame(function step() {
      const part = Math.min((Date.now() - began) / DURATION, 1);
      from.current = Math.round(
        start + (value - start) * (1 - (1 - part) ** 3)
      );
      setShown(from.current);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, still]);

  return <Txt {...props}>{shown.toLocaleString()}</Txt>;
};
