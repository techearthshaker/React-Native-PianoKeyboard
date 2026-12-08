import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import * as Tone from "tone";

import type { WebView as WebViewType } from "react-native-webview";
import { isWeb } from "./utils";

const ToneJsWebview = `
<!DOCTYPE HTML>
<html>
	<head>	
		<!--
		  Load Tone.js over HTTPS, pinned to the version in package-lock.json,
		  with Subresource Integrity so a tampered or swapped file is refused.
		  When bumping "tone", update the version and the integrity hash:
		  npm pack tone@<version> && tar xzf tone-<version>.tgz &&
		  echo "sha384-$(openssl dgst -sha384 -binary package/build/Tone.js | base64)"
		-->
		<script
		  src="https://unpkg.com/tone@15.0.4/build/Tone.js"
		  integrity="sha384-42gWnBr2Y4rlMy2jxjddYshP4nyV5xDDAi+roXFrK7tUpQlSWw7b/RgK4Qj7ozxW"
		  crossorigin="anonymous"
		></script>
		<script>
      const MIDI = new Tone.Sampler({
        urls: {
            "C1": "24.mp3",
            "C2": "36.mp3",
            "C3": "48.mp3",
            "C4": "60.mp3",
            "C5": "72.mp3",
            "C6": "84.mp3",
            "C7": "96.mp3",
            "F1": "29.mp3",
            "F2": "41.mp3",
            "F3": "53.mp3",
            "F4": "65.mp3",
            "F5": "77.mp3",
            "G5": "79.mp3",
            "E4": "64.mp3",
            "A4": "69.mp3",
        },
        attack: 0.16,
        release: 1,
        volume: -8,
        baseUrl: "https://assets.onlinepianist.com/player/sounds/",
      }).toDestination();

      function triggerAttackRelease(notes, duration, time) {
        const now = Tone.immediate();

        MIDI.triggerAttackRelease(notes, duration, time ? time : now);
      }

      function triggerAttack(notes) {
        const now = Tone.immediate();
        MIDI.triggerAttack(notes, now);
      }

      function triggerRelease(notes, time) {
        MIDI.triggerRelease(notes, time);
      }
		</script>
	</head>
</html>
`;

// Define types for the context value
type MidiContextType = {
  triggerAttack: (notes: string | string[]) => void;
  triggerRelease: (notes: string | string[], time: string) => void;
  triggerAttackRelease: (
    notes: string | string[],
    duration: string,
    time?: string
  ) => void;
};

// Provide a default context value with dummy functions (it will be replaced by the provider)
const MidiContext = createContext<MidiContextType | undefined>(undefined);

// Hook to access MidiContext in other components
export const useMidi = (): MidiContextType => {
  const context = useContext(MidiContext);
  if (!context) {
    throw new Error("useMidi must be used within a MidiProvider");
  }
  return context;
};

// Define types for the provider's props
type MidiProviderProps = {
  children: ReactNode;
};

export const MidiProvider: React.FC<MidiProviderProps> = ({ children }) => {
  // react-native-webview 14 types default the props generic to `undefined`,
  // which collapses the props to `never`; pass `object` explicitly.
  const webViewRef = useRef<WebViewType<object>>(null);
  const [MIDI, setMIDI] = useState<Tone.Sampler>();

  const triggerAttackRelease = (
    notes: string | string[],
    duration: string,
    time?: string
  ) => {
    if (isWeb()) {
      const now = Tone.immediate();

      MIDI?.triggerAttackRelease(notes, duration, time ? time : now);
    } else if (webViewRef.current) {
      if (time) {
        webViewRef.current.injectJavaScript(`
          triggerAttackRelease(${JSON.stringify(notes)}, ${JSON.stringify(
          duration
        )}, ${JSON.stringify(time)});
          `);
      } else {
        webViewRef.current.injectJavaScript(`
          triggerAttackRelease(${JSON.stringify(notes)}, ${JSON.stringify(
          duration
        )});
          `);
      }
    }
  };

  const triggerAttack = (notes: string | string[]) => {
    if (isWeb()) {
      const now = Tone.immediate();

      MIDI?.triggerAttack(notes, now);
    } else if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        triggerAttack(${JSON.stringify(notes)});
      `);
    }
  };

  const triggerRelease = (notes: string | string[], time: string) => {
    if (isWeb()) {
      MIDI?.triggerRelease(notes, time);
    } else if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        triggerRelease(${JSON.stringify(notes)}, ${JSON.stringify(time)});
      `);
    }
  };

  useEffect(() => {
    if (isWeb()) {
      const midi = new Tone.Sampler({
        urls: {
          C1: "24.mp3",
          C2: "36.mp3",
          C3: "48.mp3",
          C4: "60.mp3",
          C5: "72.mp3",
          C6: "84.mp3",
          C7: "96.mp3",
          F1: "29.mp3",
          F2: "41.mp3",
          F3: "53.mp3",
          F4: "65.mp3",
          F5: "77.mp3",
          G5: "79.mp3",
          E4: "64.mp3",
          A4: "69.mp3",
        },
        attack: 0.16,
        release: 1,
        volume: -8,
        baseUrl: "https://assets.onlinepianist.com/player/sounds/",
      }).toDestination();

      setMIDI(midi);
    }

    return () => {
      MIDI?.dispose();
    };
  }, []);

  return (
    <MidiContext.Provider
      value={{ triggerAttack, triggerRelease, triggerAttackRelease }}
    >
      {children}
      <View style={styles.webview}>
        {(Platform.OS === "android" || Platform.OS === "ios") && (
          <WebView<object>
            source={{ html: ToneJsWebview }}
            originWhitelist={["*"]}
            javaScriptEnabled={true}
            ref={webViewRef}
          />
        )}
      </View>
    </MidiContext.Provider>
  );
};

const styles = StyleSheet.create({
  webview: {
    height: 0,
    width: 0,
  },
});
