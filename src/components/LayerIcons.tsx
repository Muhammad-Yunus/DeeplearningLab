import React from 'react';
import type { LayerCategory, LayerType } from '../../shared/graphTypes';

export function DeepLearningLabLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      {/* Compact lab flask silhouette in #139B8F */}
      <path
        d="M13.5 5.5V10.5L6.4 22.8C5.5 24.4 6.6 26.5 8.5 26.5H23.5C25.4 26.5 26.5 24.4 25.6 22.8L18.5 10.5V5.5"
        fill="#139B8F"
        fillOpacity="0.08"
        stroke="#139B8F"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 5.5H20.5"
        stroke="#139B8F"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Simple neuron connections & nodes inside flask */}
      <path
        d="M16 14.2V19.4M16 19.4L11.4 22.4M16 19.4L20.6 22.4M11.4 22.4H20.6"
        stroke="#139B8F"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="14.2" r="1.6" fill="#139B8F" />
      <circle cx="16" cy="19.4" r="2.1" fill="#139B8F" />
      <circle cx="11.4" cy="22.4" r="1.6" fill="#139B8F" />
      <circle cx="20.6" cy="22.4" r="1.6" fill="#139B8F" />
    </svg>
  );
}

export function LayerCategoryIcon({
  category,
  type,
  className = 'w-6 h-6',
}: {
  category?: LayerCategory;
  type?: LayerType;
  className?: string;
}) {
  const resolvedCategory: LayerCategory =
    category ||
    (type === 'Input' || type === 'Output'
      ? 'Input/Output Layers'
      : type === 'Dense' || type === 'Flatten' || type === 'Dropout' || type === 'Reshape' || type === 'Activation'
        ? 'Core Layers'
        : type === 'Conv2D' || type === 'DepthwiseConv2D' || type === 'ConvTranspose2D' || type === 'ZeroPadding2D'
          ? 'Convolutional Layers'
          : type === 'MaxPooling2D' || type === 'AvgPooling2D' || type === 'GlobalMaxPooling2D' || type === 'GlobalAvgPooling2D'
            ? 'Pooling Layers'
            : type === 'ResNet18' || type === 'MobileNetV2' || type === 'WideResNet' || type === 'VGG16' || type === 'YOLOv8Backbone'
              ? 'Pre-Trained Models'
              : type === 'LSTM' || type === 'GRU'
                ? 'Recurrent Layers'
                : type === 'BatchNorm2D' || type === 'LayerNorm'
                  ? 'Normalization Layers'
                  : 'Object Detection Heads');

  switch (resolvedCategory) {
    case 'Input/Output Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" stroke="#475569" strokeWidth="1.6">
          <path d="M5 10h16M17 6l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M23 18H7M11 14l-4 4 4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'Core Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" stroke="#475569" strokeWidth="1.4">
          <circle cx="8" cy="7" r="2" fill="#94A3B8" />
          <circle cx="8" cy="14" r="2" fill="#94A3B8" />
          <circle cx="8" cy="21" r="2" fill="#94A3B8" />
          <circle cx="20" cy="7" r="2" fill="#64748B" />
          <circle cx="20" cy="14" r="2" fill="#64748B" />
          <circle cx="20" cy="21" r="2" fill="#64748B" />
          <path d="M10 7h8M10 7l8 7M10 14h8M10 14l8-7M10 14l8 7M10 21h8M10 21l8-7" strokeOpacity="0.7" />
        </svg>
      );
    case 'Convolutional Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none">
          {/* Isometric 3x3 convolutional filter window */}
          <path d="M14 5l9 5-9 5-9-5 9-5z" fill="#E2E8F0" stroke="#475569" strokeWidth="1.2" />
          <path d="M11 6.7l9 5M17 6.7l-9 5" stroke="#64748B" strokeWidth="0.9" />
          <path d="M14 14l7 4-7 4-7-4 7-4z" fill="#94A3B8" fillOpacity="0.45" stroke="#475569" strokeWidth="1.2" />
          <circle cx="8" cy="22" r="1.5" fill="#334155" />
          <circle cx="20" cy="22" r="1.5" fill="#334155" />
        </svg>
      );
    case 'Pooling Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none">
          <path d="M13 6l10 5.5-10 5.5-10-5.5L13 6z" fill="#F1F5F9" stroke="#475569" strokeWidth="1.2" />
          <rect x="11" y="9" width="4" height="4" transform="rotate(28 13 11)" fill="#64748B" />
          <path d="M16 17l6 3.2-6 3.2-6-3.2 6-3.2z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" />
        </svg>
      );
    case 'Pre-Trained Models':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" stroke="#475569" strokeWidth="1.5">
          <circle cx="10" cy="8" r="2.6" fill="#94A3B8" />
          <path d="M6 21v-6a3 3 0 013-3h2l3 4h5v5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 12h7v5h-7z" fill="#CBD5E1" />
          <path d="M6 21h17" strokeLinecap="round" />
        </svg>
      );
    case 'Recurrent Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" stroke="#475569" strokeWidth="1.5">
          <circle cx="8" cy="8" r="2" fill="#64748B" />
          <circle cx="20" cy="8" r="2" fill="#64748B" />
          <circle cx="8" cy="14" r="2" fill="#64748B" />
          <circle cx="20" cy="14" r="2" fill="#64748B" />
          <circle cx="8" cy="20" r="2" fill="#64748B" />
          <circle cx="20" cy="20" r="2" fill="#64748B" />
          <path d="M10 8h8M10 14h8M10 20h8M14 5v18" strokeDasharray="2 2" />
        </svg>
      );
    case 'Normalization Layers':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none">
          <path d="M5 6v16h18" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="8" y="13" width="3" height="9" fill="#64748B" />
          <rect x="13" y="9" width="3" height="13" fill="#475569" />
          <rect x="18" y="15" width="3" height="7" fill="#94A3B8" />
        </svg>
      );
    case 'Object Detection Heads':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" stroke="#0D9488" strokeWidth="1.6">
          <path d="M5 9V5h4M19 5h4v4M23 19v4h-4M9 23H5v-4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="9" y="9" width="10" height="10" rx="1" stroke="#475569" strokeWidth="1.4" />
        </svg>
      );
  }
}
