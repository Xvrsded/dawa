"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";

interface ModalBaseProps {
  show: boolean;
  zIndex?: number;
  children: React.ReactNode;
  onBackdropClick?: () => void;
}

// Shared modal wrapper for consistent overlay and smooth transitions.
export default function ModalBase({
  show,
  zIndex = 50,
  children,
  onBackdropClick,
}: ModalBaseProps) {
  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.div
          key="overlay"
          className={`fixed inset-0 flex items-center justify-center p-4`}
          style={{ zIndex }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            onClick={onBackdropClick}
          />

          {/* Content */}
          <motion.div
            key="content"
            className="relative w-full max-w-md"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
