import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { DocbookLogo } from "@/components/docbook-logo";
import { colors, onThemeChange } from "@/lib/theme";

type Props = {
  /** When true, play exit fade then call onFinished. */
  ready: boolean;
  onFinished: () => void;
};

/**
 * Branded DoctorX launch animation: pulse rings → logo spring → wordmark → exit.
 */
export function AnimatedSplash({ ready, onFinished }: Props) {
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const wordY = useRef(new Animated.Value(14)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const exiting = useRef(false);
  const introDone = useRef(false);

  useEffect(() => {
    const intro = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }),
        Animated.timing(ring1, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(wordY, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(ring2, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(tagOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.delay(280),
    ]);

    intro.start(({ finished }) => {
      if (finished) introDone.current = true;
    });

    return () => intro.stop();
  }, [logoOpacity, logoScale, ring1, ring2, wordOpacity, wordY, tagOpacity]);

  useEffect(() => {
    if (!ready || exiting.current) return;

    const tryExit = () => {
      if (!introDone.current) {
        requestAnimationFrame(tryExit);
        return;
      }
      exiting.current = true;
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 360,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onFinished();
      });
    };

    const hold = setTimeout(tryExit, 120);
    return () => clearTimeout(hold);
  }, [ready, onFinished, screenOpacity]);

  const ringStyle = (anim: Animated.Value, maxScale: number) => ({
    opacity: anim.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0, 0.35, 0],
    }),
    transform: [
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, maxScale],
        }),
      },
    ],
  });

  return (
    <Animated.View
      style={[styles.root, { opacity: screenOpacity }]}
      pointerEvents="none"
    >
      <View style={styles.orbTop} />
      <View style={styles.orbBottom} />

      <View style={styles.stage}>
        <Animated.View style={[styles.ring, ringStyle(ring1, 2.1)]} />
        <Animated.View style={[styles.ring, ringStyle(ring2, 2.6)]} />

        <Animated.View
          style={{
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}
        >
          <DocbookLogo size={96} />
        </Animated.View>

        <Animated.View
          style={{
            opacity: wordOpacity,
            transform: [{ translateY: wordY }],
            alignItems: "center",
            marginTop: 22,
          }}
        >
          <Text style={styles.wordmark}>DoctorX</Text>
          <Animated.Text style={[styles.tagline, { opacity: tagOpacity }]}>
            Care, booked.
          </Animated.Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    root: {
      ...StyleSheet.absoluteFill,
      backgroundColor: colors.splashBg,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      zIndex: 100,
    },
    orbTop: {
      position: "absolute",
      top: -80,
      left: -60,
      width: 280,
      height: 280,
      borderRadius: 140,
      backgroundColor: colors.primarySoft,
      opacity: 0.85,
    },
    orbBottom: {
      position: "absolute",
      bottom: -40,
      right: -50,
      width: 240,
      height: 240,
      borderRadius: 120,
      backgroundColor: colors.primarySoft,
      opacity: 0.7,
    },
    stage: {
      alignItems: "center",
      justifyContent: "center",
    },
    ring: {
      position: "absolute",
      width: 96,
      height: 96,
      borderRadius: 48,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    wordmark: {
      fontSize: 34,
      fontWeight: "700",
      letterSpacing: -0.6,
      color: colors.ink,
    },
    tagline: {
      marginTop: 6,
      fontSize: 15,
      color: colors.muted,
      letterSpacing: 0.2,
    },
  });
let styles = makeStyles();
onThemeChange(() => {
  styles = makeStyles();
});
