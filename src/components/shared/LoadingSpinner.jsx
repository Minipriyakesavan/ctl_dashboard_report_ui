import React from 'react';

export default function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="loading">
      <div className="spinner" />
      {text}
    </div>
  );
}
