// src/components/ui/LoadingSpinner.jsx
import React from 'react';
import PropTypes from 'prop-types';

const LoadingSpinner = ({ 
  message = "Cargando...", 
  size = 'medium',
  color = 'blue',
  fullScreen = true 
}) => {
  const sizeClasses = {
    small: 'h-8 w-8',
    medium: 'h-12 w-12',
    large: 'h-16 w-16'
  };

  const colorClasses = {
    blue: 'border-blue-500',
    green: 'border-green-500',
    red: 'border-red-500',
    indigo: 'border-indigo-500'
  };

  return (
    <div className={`${fullScreen ? 'fixed inset-0' : ''} flex items-center justify-center bg-black bg-opacity-50 z-50`}>
      <div className="bg-white p-6 rounded-lg shadow-xl flex flex-col items-center">
        <div 
          className={`animate-spin rounded-full ${sizeClasses[size]} border-t-2 border-b-2 ${colorClasses[color]} mb-4`}
        ></div>
        {message && <p className="text-gray-700">{message}</p>}
      </div>
    </div>
  );
};

LoadingSpinner.propTypes = {
  message: PropTypes.string,
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  color: PropTypes.oneOf(['blue', 'green', 'red', 'indigo']),
  fullScreen: PropTypes.bool
};

export default LoadingSpinner;
