import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Sparkles, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

/**
 * Campo com IA e entrada por áudio/texto.
 *
 * Props:
 * - label: rótulo do campo
 * - value / onChange: texto do textarea
 * - onAiGenerate: async (text) => resultString  (chamado ao clicar em "Gerar com IA")
 * - onAiResult: (resultString) => void          (aplica o resultado no estado do pai)
 * - placeholder, rows
 * - hint: texto de ajuda
 */
const AiField = ({
  label,
  value,
  onChange,
  onAiGenerate,
  onAiResult,
  placeholder,
  rows = 4,
  hint,
}) => {
  const [recording, setRecording] = useState(false);
  const [generating, setGenerating] = useState(false);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef(value || '');

  useEffect(() => {
    baseTextRef.current = value || '';
  }, [value]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch (_) {}
    };
  }, []);

  const toggleAudio = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast.error(
        'Reconhecimento de voz não é suportado neste navegador. Use o Chrome.',
      );
      return;
    }

    if (recording) {
      try {
        recognitionRef.current?.stop();
      } catch (_) {}
      setRecording(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;

    const base = baseTextRef.current ? baseTextRef.current + ' ' : '';
    let finalChunk = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      onChange((base + finalChunk + interim).trimEnd());
    };

    recognition.onend = () => {
      setRecording(false);
    };

    recognition.onerror = (event) => {
      setRecording(false);
      if (event.error && event.error !== 'no-speech') {
        toast.error(`Erro no reconhecimento de voz: ${event.error}`);
      }
    };

    recognition.start();
    recognitionRef.current = recognition;
    setRecording(true);
    toast.success('Gravando áudio... clique novamente para parar.');
  };

  const handleAi = async () => {
    const text = (value || '').trim();
    if (!text) {
      toast.error('Descreva algo no campo antes de gerar com IA.');
      return;
    }
    if (!onAiGenerate) {
      toast.error('Gerador de IA não configurado para este campo.');
      return;
    }

    setGenerating(true);
    try {
      const result = await onAiGenerate(text);
      if (onAiResult && result) {
        onAiResult(result);
      }
      toast.success('Conteúdo gerado pela IA.');
    } catch (err) {
      console.error('AI generate error:', err);
      toast.error(err?.message || 'Falha ao gerar conteúdo com IA.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">{label}</Label>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={recording ? 'destructive' : 'outline'}
            size="sm"
            onClick={toggleAudio}
            disabled={generating}
            className="gap-1.5"
            title={recording ? 'Parar gravação' : 'Falar (áudio)'}
          >
            {recording ? (
              <>
                <MicOff className="h-4 w-4" />
                Parar
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" />
                Áudio
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleAi}
            disabled={generating || recording}
            className="gap-1.5 bg-primary hover:bg-primary/90"
            title="Gerar com IA"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Gerando...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Gerar com IA
              </>
            )}
          </Button>
        </div>
      </div>
      <textarea
        className="flex min-h-[80px] w-full rounded-xl border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-y"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={generating}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
};

export default AiField;
