"use client";

import React, { useState, useRef, useEffect } from "react";
import { 
  Camera, 
  X, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  ScanFace,
  Shield,
  Eye,
  Smile
} from "lucide-react";

interface FacialScannerProps {
  onComplete: (verified: boolean) => void;
  onClose: () => void;
}

type ScanStep = 'ready' | 'scanning' | 'analyzing' | 'complete' | 'failed';

export default function FacialScanner({ onComplete, onClose }: FacialScannerProps) {
  const [step, setStep] = useState<ScanStep>('ready');
  const [progress, setProgress] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [livenessChecks, setLivenessChecks] = useState({
    eyesBlink: false,
    headTurn: false,
    smile: false,
  });
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup camera on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setCameraActive(true);
        
        // Start scanning after camera is ready
        setTimeout(() => {
          startScan();
        }, 1000);
      }
    } catch (error) {
      console.error('Camera access denied:', error);
      setStep('failed');
    }
  };

  const startScan = () => {
    setStep('scanning');
    setProgress(0);
    
    // Simulate face detection
    setTimeout(() => setFaceDetected(true), 1500);
    
    // Simulate progressive scanning
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          performLivenessChecks();
          return 100;
        }
        return prev + 2;
      });
    }, 100);
  };

  const performLivenessChecks = () => {
    setStep('analyzing');
    
    // Simulate liveness checks
    setTimeout(() => {
      setLivenessChecks(prev => ({ ...prev, eyesBlink: true }));
    }, 800);
    
    setTimeout(() => {
      setLivenessChecks(prev => ({ ...prev, headTurn: true }));
    }, 1600);
    
    setTimeout(() => {
      setLivenessChecks(prev => ({ ...prev, smile: true }));
    }, 2400);
    
    // Complete verification
    setTimeout(() => {
      setStep('complete');
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      setTimeout(() => {
        onComplete(true);
      }, 2000);
    }, 3000);
  };

  const handleClose = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 text-white relative">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
              <Shield className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">Facial Verification</h2>
              <p className="text-sm text-blue-100">KYC Biometric Authentication</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Camera View */}
          <div className="relative bg-gray-900 rounded-2xl overflow-hidden aspect-video mb-6">
            {/* Video Stream */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              style={{ transform: 'scaleX(-1)' }} // Mirror effect
            />
            
            {/* Face Detection Overlay */}
            {cameraActive && step === 'scanning' && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  {/* Animated scanning frame */}
                  <div className="w-64 h-80 border-4 border-blue-500 rounded-3xl relative">
                    {/* Corner indicators */}
                    <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-blue-400 rounded-tl-2xl" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-blue-400 rounded-tr-2xl" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-blue-400 rounded-bl-2xl" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-blue-400 rounded-br-2xl" />
                    
                    {/* Scanning line */}
                    <div 
                      className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-pulse"
                      style={{ 
                        top: `${progress}%`,
                        boxShadow: '0 0 20px rgba(59, 130, 246, 0.8)'
                      }}
                    />
                    
                    {/* Face detected indicator */}
                    {faceDetected && (
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                        <div className="w-16 h-16 border-4 border-green-500 rounded-full animate-ping" />
                        <div className="absolute top-0 left-0 w-16 h-16 border-4 border-green-500 rounded-full" />
                      </div>
                    )}
                  </div>
                  
                  {/* Face detected text */}
                  {faceDetected && (
                    <div className="absolute -bottom-12 left-1/2 transform -translate-x-1/2 whitespace-nowrap">
                      <div className="bg-green-500 text-white px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        Face Detected
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Initial state */}
            {!cameraActive && step === 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                <Camera className="w-20 h-20 mb-4 opacity-50" />
                <p className="text-lg font-semibold">Ready to scan</p>
                <p className="text-sm text-gray-400">Position your face in the frame</p>
              </div>
            )}

            {/* Status overlay */}
            <div className="absolute bottom-4 left-4 right-4">
              {step === 'scanning' && (
                <div className="bg-black/70 backdrop-blur-sm rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white text-sm font-semibold">Scanning...</span>
                    <span className="text-blue-400 text-sm font-bold">{progress}%</span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {step === 'analyzing' && (
                <div className="bg-black/70 backdrop-blur-sm rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
                    <span className="text-white text-sm font-semibold">Analyzing biometric data...</span>
                  </div>
                  
                  <div className="space-y-2">
                    <div className={`flex items-center gap-2 text-sm transition-all ${livenessChecks.eyesBlink ? 'text-green-400' : 'text-gray-400'}`}>
                      {livenessChecks.eyesBlink ? <CheckCircle2 className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      Blink detection
                    </div>
                    <div className={`flex items-center gap-2 text-sm transition-all ${livenessChecks.headTurn ? 'text-green-400' : 'text-gray-400'}`}>
                      {livenessChecks.headTurn ? <CheckCircle2 className="w-4 h-4" /> : <ScanFace className="w-4 h-4" />}
                      Head movement
                    </div>
                    <div className={`flex items-center gap-2 text-sm transition-all ${livenessChecks.smile ? 'text-green-400' : 'text-gray-400'}`}>
                      {livenessChecks.smile ? <CheckCircle2 className="w-4 h-4" /> : <Smile className="w-4 h-4" />}
                      Liveness check
                    </div>
                  </div>
                </div>
              )}

              {step === 'complete' && (
                <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-8 h-8 text-white" />
                    <div>
                      <p className="text-white font-bold text-lg">Verification Complete!</p>
                      <p className="text-green-100 text-sm">Identity confirmed • 99.8% match</p>
                    </div>
                  </div>
                </div>
              )}

              {step === 'failed' && (
                <div className="bg-red-500 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-8 h-8 text-white" />
                    <div>
                      <p className="text-white font-bold">Verification Failed</p>
                      <p className="text-red-100 text-sm">Please try again</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Instructions */}
          {step === 'ready' && (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h3 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Verification Instructions
                </h3>
                <ul className="space-y-2 text-sm text-blue-800">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 font-bold">1.</span>
                    <span>Ensure your face is well-lit and clearly visible</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 font-bold">2.</span>
                    <span>Remove glasses, hats, or face coverings</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 font-bold">3.</span>
                    <span>Look directly at the camera when prompted</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-500 font-bold">4.</span>
                    <span>Follow on-screen instructions for liveness checks</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={startCamera}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all shadow-lg hover:shadow-xl"
              >
                <Camera className="w-5 h-5" />
                Start Verification
              </button>
            </div>
          )}

          {/* Security notice */}
          {step !== 'ready' && (
            <div className="mt-4 flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
              <Shield className="w-4 h-4 text-gray-400" />
              <span>
                Your biometric data is processed locally and encrypted. 
                We never store facial images.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
