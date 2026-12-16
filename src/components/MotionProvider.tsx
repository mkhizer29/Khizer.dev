"use client";

import { MotionConfig } from "framer-motion";

/**
 * framer-motion ignores the OS "reduce motion" setting unless told to.
 * With "user", visitors who ask for less motion get fades only: no slides,
 * scales or looping movement.
 */
export default function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
