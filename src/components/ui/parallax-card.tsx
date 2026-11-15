import { useMemo, useRef } from "react";
import { motion, useScroll, useTransform, useSpring, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Capacitor } from "@capacitor/core";

interface ParallaxCardProps {
  children: React.ReactNode;
  offset?: number;
  className?: string;
  stiffness?: number;
  damping?: number;
}

export const ParallaxCard = (props: ParallaxCardProps) => {
  const prefersReducedMotion = useReducedMotion();
  const isNativeIOS = useMemo(() =>
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios", []);

  // Do not subscribe to scroll or create springs for a static native surface.
  // Keeping the hooks in a child also gives every scroll observer a real target.
  if (prefersReducedMotion || isNativeIOS) {
    return <div className={cn(props.className)}>{props.children}</div>;
  }
  return <AnimatedParallaxCard {...props} />;
};

const AnimatedParallaxCard = ({
  children,
  offset = 20,
  stiffness = 100,
  damping = 30,
  className,
}: ParallaxCardProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  
  // Transform scroll progress to Y translation
  const yRange = useTransform(scrollYProgress, [0, 1], [offset * 0.65, -offset * 0.65]);
  const y = useSpring(yRange, { stiffness, damping });
  
  // Subtle scale effect
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.992, 1, 0.992]);
  const scaleSpring = useSpring(scale, { stiffness: 170, damping: 36 });
  
  // Subtle opacity for depth
  const opacity = useTransform(scrollYProgress, [0, 0.3, 0.7, 1], [0.9, 1, 1, 0.9]);
  
  return (
    <motion.div
      ref={ref}
      style={{ 
        y, 
        scale: scaleSpring, 
        opacity,
        willChange: 'transform, opacity',
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
};
