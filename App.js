import React, { useEffect, useMemo, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import mobileAds, {
  BannerAd,
  BannerAdSize,
  TestIds,
} from "react-native-google-mobile-ads";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";

const STORAGE_KEY = "dias-sem-objetivos";
const MARCOS = [1, 3, 7, 14, 30, 60, 90, 180, 365];
const SUGESTOES = [
  "Doce",
  "Delivery",
  "Redes sociais",
  "Refrigerante",
  "Gastos por impulso",
  "Procrastinação",
  "Fast food",
  "Compras desnecessárias",
];

const C = {
  background: "#EFECE4",
  surface: "#F7F6F2",
  white: "#FFFFFF",
  green: "#1F5E43",
  greenDark: "#174832",
  greenLight: "#E6F0EB",
  text: "#182620",
  muted: "#5F6F67",
  subtle: "#9AA69F",
  border: "#E4E6DF",
  red: "#B84A39",
  redLight: "#FFF8F6",
};

function vibrar(tipo = "light") {
  try {
    if (tipo === "success") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (tipo === "warning") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Feedback tátil indisponível.
  }
}

function formatarData(timestamp, compacto = false) {
  return new Date(timestamp).toLocaleString("pt-BR", {
    day: "2-digit",
    month: compacto ? "2-digit" : "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: compacto ? undefined : "2-digit",
  });
}

function calcularTempo(startedAt, agora) {
  const diferenca = Math.max(0, agora - startedAt);
  const totalDias = Math.floor(diferenca / 86400000);
  const anos = Math.floor(totalDias / 365);
  const dias = totalDias % 365;

  return {
    totalDias,
    anos,
    dias,
    horas: Math.floor((diferenca % 86400000) / 3600000),
    minutos: Math.floor((diferenca % 3600000) / 60000),
    segundos: Math.floor((diferenca % 60000) / 1000),
  };
}

function gerarId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function Botao({
  children,
  onPress,
  variant = "outline",
  style,
  textStyle,
  disabled = false,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.buttonPrimary,
        variant === "danger" && styles.buttonDanger,
        variant === "soft" && styles.buttonSoft,
        variant === "outline" && styles.buttonOutline,
        variant === "dangerOutline" && styles.buttonDangerOutline,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          variant === "primary" && styles.buttonTextLight,
          variant === "danger" && styles.buttonTextLight,
          variant === "soft" && styles.buttonTextGreen,
          variant === "outline" && styles.buttonTextMuted,
          variant === "dangerOutline" && styles.buttonTextDanger,
          textStyle,
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

export default function App() {
  const [objetivos, setObjetivos] = useState([]);
  const [objetivoAtivo, setObjetivoAtivo] = useState(null);
  const [modoCriacao, setModoCriacao] = useState(true);
  const [titulo, setTitulo] = useState("");
  const [tipoInicio, setTipoInicio] = useState("agora");
  const [dataInicio, setDataInicio] = useState(new Date());
  const [mostrarDataPicker, setMostrarDataPicker] = useState(false);
  const [modoDataPicker, setModoDataPicker] = useState("date");
  const [erroData, setErroData] = useState("");
  const [confirmarDesistencia, setConfirmarDesistencia] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const [carregado, setCarregado] = useState(false);
  const [adMobPronto, setAdMobPronto] = useState(false);

  // Carrega os objetivos salvos no aparelho.
  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const dados = await AsyncStorage.getItem(STORAGE_KEY);
        if (dados) {
          const parsed = JSON.parse(dados);
          if (Array.isArray(parsed)) {
            const validos = parsed.filter(
              (item) =>
                item &&
                typeof item.id === "string" &&
                typeof item.title === "string" &&
                item.title.trim() !== "" &&
                Number.isFinite(item.startedAt) &&
                item.startedAt <= Date.now()
            );
            if (ativo) setObjetivos(validos);
          }
        }
      } catch (erro) {
        console.error("Erro ao carregar objetivos:", erro);
      } finally {
        if (ativo) setCarregado(true);
      }
    }

    carregar();
    return () => {
      ativo = false;
    };
  }, []);

  // Salva alterações localmente.
  useEffect(() => {
    if (!carregado) return;

    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(objetivos)).catch(
      (erro) => console.error("Erro ao salvar objetivos:", erro)
    );
  }, [objetivos, carregado]);

  // Atualiza o contador a cada segundo.
  useEffect(() => {
    const intervalo = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  // Inicializa o Google AdMob.
  useEffect(() => {
    let ativo = true;

    async function inicializarAdMob() {
      try {
        await mobileAds().initialize();

        if (ativo) {
          setAdMobPronto(true);
        }
      } catch (erro) {
        console.warn("Erro ao inicializar AdMob:", erro);
      }
    }

    inicializarAdMob();

    return () => {
      ativo = false;
    };
  }, []);

  const objetivoSelecionado = useMemo(
    () => objetivos.find((item) => item.id === objetivoAtivo) || null,
    [objetivos, objetivoAtivo]
  );

  const tempo = objetivoSelecionado
    ? calcularTempo(objetivoSelecionado.startedAt, agora)
    : null;

  const marcoAtual = tempo
    ? MARCOS.find((marco) => tempo.totalDias < marco) || null
    : null;

  const marcoAnterior = tempo
    ? [...MARCOS].reverse().find((marco) => tempo.totalDias >= marco) || 0
    : 0;

  const progresso = tempo
    ? marcoAtual
      ? Math.min(
        100,
        ((tempo.totalDias - marcoAnterior) /
          (marcoAtual - marcoAnterior)) *
        100
      )
      : 100
    : 0;

  const dataFutura =
    tipoInicio === "anterior" && dataInicio.getTime() > agora;

  function limparFormulario() {
    setTitulo("");
    setTipoInicio("agora");
    setDataInicio(new Date());
    setMostrarDataPicker(false);
    setModoDataPicker("date");
    setErroData("");
    setConfirmarDesistencia(false);
  }

  function criarObjetivo() {
    Keyboard.dismiss();

    const nome = titulo.trim();
    if (!nome) return;

    const inicio =
      tipoInicio === "agora" ? Date.now() : dataInicio.getTime();

    if (!Number.isFinite(inicio) || inicio > Date.now()) {
      setErroData("Escolha uma data e horário que já tenham passado.");
      return;
    }

    const novoObjetivo = {
      id: gerarId(),
      title: nome,
      startedAt: inicio,
    };

    setObjetivos((anteriores) => [...anteriores, novoObjetivo]);
    setObjetivoAtivo(novoObjetivo.id);
    setModoCriacao(false);
    limparFormulario();
    vibrar("success");
  }

  function selecionarObjetivo(id) {
    setObjetivoAtivo(id);
    setModoCriacao(false);
    setConfirmarDesistencia(false);
  }

  function abrirCriacao() {
    setModoCriacao(true);
    setObjetivoAtivo(null);
    limparFormulario();
  }

  function desistir() {
    if (!objetivoSelecionado) return;

    const idRemovido = objetivoSelecionado.id;
    setObjetivos((anteriores) =>
      anteriores.filter((item) => item.id !== idRemovido)
    );

    setObjetivoAtivo(null);
    setModoCriacao(true);
    limparFormulario();
    vibrar("warning");
  }

  function confirmarExclusao() {
    desistir();
  }

  function alterarData(event, selecionada) {
    if (Platform.OS === "android") setMostrarDataPicker(false);
    if (selecionada) {
      setDataInicio(selecionada);
      setErroData("");
    }
  }

  function resumoDoTempo(timestamp) {
    const t = calcularTempo(timestamp, agora);
    return t.anos > 0
      ? `${t.anos}a${t.dias > 0 ? ` ${t.dias}d` : ""}`
      : `${t.totalDias}d`;
  }

  if (!carregado) {
    return (
      <SafeAreaView style={styles.loading}>
        <StatusBar barStyle="dark-content" backgroundColor={C.background} />
        <Text style={styles.loadingText}>Carregando...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={C.background} />
      <View style={styles.container}>
        {/* CABEÇALHO */}
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>✦</Text>
            </View>
            <View>
              <Text style={styles.appName}>Dias Sem...</Text>
              <Text style={styles.tagline}>Um dia de cada vez.</Text>
            </View>
          </View>

          <View style={styles.offlineBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.offlineText}>100% offline</Text>
          </View>
        </View>

        {/* ABAS DOS OBJETIVOS */}
        <View style={styles.tabsArea}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabsScroll}
            contentContainerStyle={styles.tabsContent}
            keyboardShouldPersistTaps="handled"
          >
            {objetivos.map((item) => {
              const selecionado =
                objetivoAtivo === item.id && !modoCriacao;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => selecionarObjetivo(item.id)}
                  style={[
                    styles.objectiveTab,
                    selecionado && styles.objectiveTabSelected,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.objectiveTabTitle,
                      selecionado && styles.objectiveTabTitleSelected,
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.objectiveTabTime,
                      selecionado && styles.objectiveTabTimeSelected,
                    ]}
                  >
                    {resumoDoTempo(item.startedAt)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Botao
            variant={modoCriacao ? "soft" : "outline"}
            onPress={abrirCriacao}
            style={styles.newButton}
            textStyle={styles.newButtonText}
          >
            + Novo
          </Botao>
        </View>

        <ScrollView
          style={styles.mainScroll}
          contentContainerStyle={styles.mainContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {modoCriacao || !objetivoSelecionado ? (
            /* FORMULÁRIO */
            <View style={styles.card}>
              <View style={styles.formHeader}>
                <View style={styles.formIcon}>
                  <Text style={styles.formIconText}>＋</Text>
                </View>
                <Text style={styles.formTitle}>Comece hoje.</Text>
                <Text style={styles.formDescription}>
                  Escolha algo que deseja deixar para trás e acompanhe sua
                  evolução, segundo após segundo.
                </Text>
              </View>

              <Text style={styles.label}>Do que você quer ficar sem?</Text>
              <TextInput
                value={titulo}
                onChangeText={setTitulo}
                placeholder="Ex.: doces, delivery..."
                placeholderTextColor={C.subtle}
                maxLength={40}
                autoCapitalize="sentences"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={criarObjetivo}
                style={styles.input}
              />

              <View style={styles.suggestionsSection}>
                <Text style={styles.eyebrow}>SUGESTÕES RÁPIDAS</Text>
                <View style={styles.suggestions}>
                  {SUGESTOES.map((sugestao) => {
                    const selecionada = titulo === sugestao;
                    return (
                      <Pressable
                        key={sugestao}
                        onPress={() => {
                          setTitulo(sugestao);
                          vibrar();
                        }}
                        style={[
                          styles.suggestion,
                          selecionada && styles.suggestionSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.suggestionText,
                            selecionada && styles.suggestionTextSelected,
                          ]}
                        >
                          {sugestao}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Text style={[styles.label, styles.startLabel]}>
                Quando você começou?
              </Text>

              <View style={styles.startOptions}>
                <Pressable
                  onPress={() => {
                    setTipoInicio("agora");
                    setErroData("");
                    setMostrarDataPicker(false);
                  }}
                  style={[
                    styles.startOption,
                    tipoInicio === "agora" && styles.startOptionSelected,
                  ]}
                >
                  <Text style={styles.startOptionTitle}>Começar agora</Text>
                  <Text style={styles.startOptionDescription}>
                    Iniciar a contagem neste momento.
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setTipoInicio("anterior");
                    setErroData("");
                  }}
                  style={[
                    styles.startOption,
                    tipoInicio === "anterior" && styles.startOptionSelected,
                  ]}
                >
                  <Text style={styles.startOptionTitle}>
                    Já comecei antes
                  </Text>
                  <Text style={styles.startOptionDescription}>
                    Informar uma data anterior.
                  </Text>
                </Pressable>
              </View>

              {tipoInicio === "anterior" && (
                <View style={styles.dateSection}>
                  <Text style={styles.label}>Data e horário de início</Text>
                  <Pressable
                    onPress={() => {
                      setModoDataPicker("date");
                      setMostrarDataPicker(true);
                    }}
                    style={styles.dateButton}
                  >
                    <Text style={styles.dateButtonText}>
                      {formatarData(dataInicio.getTime())}
                    </Text>
                    <Text style={styles.dateButtonIcon}>▦</Text>
                  </Pressable>

                  {mostrarDataPicker && (
                    <DateTimePicker
                      value={dataInicio}
                      mode={modoDataPicker}
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      maximumDate={modoDataPicker === "date" ? new Date() : undefined}
                      onChange={(event, selecionada) => {
                        if (Platform.OS === "android") setMostrarDataPicker(false);
                        if (selecionada) {
                          const novaData = new Date(dataInicio);
                          if (modoDataPicker === "date") {
                            novaData.setFullYear(
                              selecionada.getFullYear(),
                              selecionada.getMonth(),
                              selecionada.getDate()
                            );
                          } else {
                            novaData.setHours(
                              selecionada.getHours(),
                              selecionada.getMinutes(),
                              0,
                              0
                            );
                          }
                          setDataInicio(novaData);
                          setErroData("");
                        }
                      }}
                    />
                  )}

                  {mostrarDataPicker && Platform.OS === "ios" && (
                    <View style={styles.pickerActions}>
                      <Botao variant="soft" onPress={() => setMostrarDataPicker(false)}>
                        Confirmar
                      </Botao>
                    </View>
                  )}

                  <Pressable
                    onPress={() => {
                      setModoDataPicker("time");
                      setMostrarDataPicker(true);
                    }}
                    style={styles.timeButton}
                  >
                    <Text style={styles.timeButtonText}>
                      Horário:{" "}
                      {dataInicio.toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </Pressable>

                  {dataFutura && (
                    <Text style={styles.errorText}>
                      A data de início não pode ser futura. Escolha uma data e
                      horário anteriores ao momento atual.
                    </Text>
                  )}
                </View>
              )}

              {!!erroData && <Text style={styles.errorText}>{erroData}</Text>}

              <Botao
                variant="primary"
                onPress={criarObjetivo}
                disabled={!titulo.trim() || dataFutura}
                style={styles.createButton}
                textStyle={styles.createButtonText}
              >
                Começar minha contagem →
              </Botao>

              <Text style={styles.privacyText}>
                Sua jornada fica salva somente neste dispositivo.
              </Text>
            </View>
          ) : (
            /* PAINEL PRINCIPAL */
            <View style={styles.card}>
              <View style={styles.dashboardHeader}>
                <View style={styles.statusBadge}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.statusText}>EM ANDAMENTO</Text>
                </View>
                <Text style={styles.dashboardTitle}>
                  Sem {objetivoSelecionado.title}
                </Text>
                <Text style={styles.dashboardDescription}>
                  Cada segundo representa uma nova conquista.
                </Text>
              </View>

              {/* CONTADOR */}
              <View style={styles.counterCard}>
                <Text style={styles.counterEyebrow}>VOCÊ ESTÁ HÁ</Text>

                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[
                    styles.counterNumber,
                    tempo.anos === 0 && styles.counterNumberLarge,
                  ]}
                >
                  {tempo.anos > 0
                    ? `${tempo.anos} ${tempo.anos === 1 ? "ano" : "anos"}${tempo.dias > 0
                      ? ` e ${tempo.dias} ${tempo.dias === 1 ? "dia" : "dias"
                      }`
                      : ""
                    }`
                    : tempo.totalDias.toLocaleString("pt-BR")}
                </Text>

                {tempo.anos === 0 && (
                  <Text style={styles.counterUnit}>
                    {tempo.totalDias === 1 ? "dia" : "dias"}
                  </Text>
                )}

                {/* DESISTIR */}
                <View style={styles.giveUpArea}>
                  {!confirmarDesistencia ? (
                    <Botao
                      variant="dangerOutline"
                      onPress={() => {
                        setConfirmarDesistencia(true);
                        vibrar();
                      }}
                      style={styles.giveUpButton}
                      textStyle={styles.giveUpText}
                    >
                      Eu desisto
                    </Botao>
                  ) : (
                    <View style={styles.confirmBox}>
                      <Text style={styles.confirmText}>
                        Tem certeza de que deseja zerar esta contagem?
                      </Text>
                      <View style={styles.confirmActions}>
                        <Botao
                          variant="outline"
                          onPress={() => setConfirmarDesistencia(false)}
                          style={styles.confirmButton}
                        >
                          Continuar firme
                        </Botao>
                        <Botao
                          variant="danger"
                          onPress={confirmarExclusao}
                          style={styles.confirmButton}
                        >
                          Sim, zerar tudo
                        </Botao>
                      </View>
                    </View>
                  )}
                </View>

                {/* HORAS, MINUTOS E SEGUNDOS */}
                <View style={styles.timeGrid}>
                  {[
                    { valor: tempo.horas, label: "Horas" },
                    { valor: tempo.minutos, label: "Minutos" },
                    { valor: tempo.segundos, label: "Segundos" },
                  ].map((item) => (
                    <View key={item.label} style={styles.timeBox}>
                      <Text style={styles.timeValue}>
                        {String(item.valor).padStart(2, "0")}
                      </Text>
                      <Text style={styles.timeLabel}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* DATA DE INÍCIO */}
              <View style={styles.startDate}>
                <Text style={styles.startDateLabel}>INÍCIO DA JORNADA</Text>
                <Text style={styles.startDateValue}>
                  {formatarData(objetivoSelecionado.startedAt)}
                </Text>
              </View>

              {/* PROGRESSO */}
              <View style={styles.progressCard}>
                <View style={styles.progressHeader}>
                  <View style={styles.progressHeading}>
                    <Text style={styles.progressTitle}>Próximo marco</Text>
                    <Text style={styles.progressDescription}>
                      {marcoAtual
                        ? `${marcoAtual} dias de conquista`
                        : "Todos os marcos alcançados!"}
                    </Text>
                  </View>
                  <Text style={styles.progressPercent}>
                    {Math.round(progresso)}%
                  </Text>
                </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${progresso}%` },
                    ]}
                  />
                </View>

                <View style={styles.milestones}>
                  {MARCOS.map((marco) => {
                    const alcancado = tempo.totalDias >= marco;
                    return (
                      <View key={marco} style={styles.milestone}>
                        <View
                          style={[
                            styles.milestoneCircle,
                            alcancado && styles.milestoneCircleDone,
                          ]}
                        >
                          <Text
                            style={[
                              styles.milestoneCheck,
                              alcancado && styles.milestoneCheckDone,
                            ]}
                          >
                            {alcancado ? "✓" : "·"}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.milestoneLabel,
                            alcancado && styles.milestoneLabelDone,
                          ]}
                        >
                          {marco}d
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          )}
        </ScrollView>

        {/* RODAPÉ / GOOGLE ADMOB */}
        <View style={styles.footer}>
          <View style={styles.adPlaceholder}>
            {adMobPronto ? (
              <BannerAd
                unitId="ca-app-pub-2827757184305410/1825810765"
                size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
                onAdFailedToLoad={(erro) => {
                  console.warn("Erro ao carregar banner:", erro);
                }}
              />
            ) : (
              <Text style={styles.adSubtitle}>
                Carregando anúncio...
              </Text>
            )}
          </View>

          <Text style={styles.footerText}>
            Dias Sem... · Um dia de cada vez.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.background,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.background,
  },
  loadingText: {
    color: C.muted,
    fontSize: 14,
  },
  container: {
    flex: 1,
    width: "100%",
    maxWidth: 850,
    alignSelf: "center",
    paddingHorizontal: 14,
  },
  header: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    gap: 8,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: C.green,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: C.white,
    fontSize: 25,
    fontWeight: "700",
  },
  appName: {
    color: C.text,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  tagline: {
    color: C.muted,
    fontSize: 12,
    marginTop: 2,
  },
  offlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 30,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: C.green,
  },
  offlineText: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "600",
  },
  tabsArea: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 14,
  },
  tabsScroll: {
    flex: 1,
  },
  tabsContent: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 2,
  },
  objectiveTab: {
    maxWidth: 180,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.white,
  },
  objectiveTabSelected: {
    backgroundColor: C.green,
    borderColor: C.green,
  },
  objectiveTabTitle: {
    flexShrink: 1,
    color: C.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  objectiveTabTitleSelected: {
    color: C.white,
  },
  objectiveTabTime: {
    color: C.green,
    backgroundColor: C.greenLight,
    borderRadius: 6,
    overflow: "hidden",
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontSize: 10,
    fontWeight: "800",
  },
  objectiveTabTimeSelected: {
    color: C.white,
    backgroundColor: "#FFFFFF25",
  },
  newButton: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  newButtonText: {
    fontSize: 12,
  },
  mainScroll: {
    flex: 1,
  },
  mainContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingTop: 5,
    paddingBottom: 18,
  },
  card: {
    width: "100%",
    alignSelf: "center",
    padding: 18,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
  },
  formHeader: {
    alignItems: "center",
    marginBottom: 25,
  },
  formIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: C.greenLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  formIconText: {
    color: C.green,
    fontSize: 34,
    fontWeight: "300",
  },
  formTitle: {
    color: C.text,
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  formDescription: {
    maxWidth: 330,
    color: C.muted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
  },
  label: {
    color: C.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 9,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.white,
    paddingHorizontal: 14,
    color: C.text,
    fontSize: 15,
  },
  suggestionsSection: {
    marginTop: 21,
  },
  eyebrow: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 11,
  },
  suggestions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  suggestion: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 30,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: C.white,
  },
  suggestionSelected: {
    borderColor: C.green,
    backgroundColor: C.greenLight,
  },
  suggestionText: {
    color: C.muted,
    fontSize: 11,
  },
  suggestionTextSelected: {
    color: C.green,
    fontWeight: "700",
  },
  startLabel: {
    marginTop: 24,
  },
  startOptions: {
    flexDirection: "row",
    gap: 9,
  },
  startOption: {
    flex: 1,
    minHeight: 84,
    justifyContent: "center",
    padding: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.white,
  },
  startOptionSelected: {
    borderColor: C.green,
    backgroundColor: C.greenLight,
  },
  startOptionTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
  },
  startOptionDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
  },
  dateSection: {
    marginTop: 18,
  },
  dateButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 11,
    backgroundColor: C.white,
  },
  dateButtonText: {
    color: C.text,
    fontSize: 12,
    flexShrink: 1,
  },
  dateButtonIcon: {
    color: C.green,
    fontSize: 19,
    marginLeft: 8,
  },
  pickerActions: {
    alignItems: "flex-end",
    marginTop: 8,
  },
  timeButton: {
    alignSelf: "flex-start",
    paddingVertical: 9,
  },
  timeButtonText: {
    color: C.green,
    fontWeight: "700",
    fontSize: 12,
  },
  errorText: {
    color: C.red,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 9,
  },
  button: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 11,
  },
  buttonPrimary: {
    backgroundColor: C.green,
  },
  buttonDanger: {
    backgroundColor: C.red,
  },
  buttonSoft: {
    backgroundColor: C.greenLight,
    borderWidth: 1,
    borderColor: C.green,
  },
  buttonOutline: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  buttonDangerOutline: {
    backgroundColor: C.redLight,
    borderWidth: 1,
    borderColor: "#B84A3945",
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  buttonTextLight: {
    color: C.white,
  },
  buttonTextGreen: {
    color: C.green,
  },
  buttonTextMuted: {
    color: C.muted,
  },
  buttonTextDanger: {
    color: C.red,
  },
  pressed: {
    opacity: 0.78,
  },
  createButton: {
    minHeight: 52,
    marginTop: 25,
    borderRadius: 12,
  },
  createButtonText: {
    fontSize: 14,
  },
  privacyText: {
    color: C.muted,
    fontSize: 10,
    textAlign: "center",
    marginTop: 17,
  },
  dashboardHeader: {
    alignItems: "center",
    marginBottom: 22,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 30,
    backgroundColor: C.greenLight,
    marginBottom: 13,
  },
  statusText: {
    color: C.green,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  dashboardTitle: {
    color: C.text,
    fontSize: 27,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.7,
  },
  dashboardDescription: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 7,
  },
  counterCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 25,
    alignItems: "center",
  },
  counterEyebrow: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  counterNumber: {
    color: C.green,
    fontSize: 53,
    fontWeight: "800",
    letterSpacing: -2.5,
    textAlign: "center",
    marginTop: 8,
    maxWidth: "100%",
  },
  counterNumberLarge: {
    fontSize: 76,
    letterSpacing: -4,
  },
  counterUnit: {
    color: C.muted,
    fontSize: 15,
    fontWeight: "700",
    marginTop: -2,
  },
  giveUpArea: {
    width: "100%",
    alignItems: "center",
    marginTop: 22,
  },
  giveUpButton: {
    borderWidth: 1,
    borderColor: "#B84A3945",
    backgroundColor: C.redLight,
    minWidth: 150,
  },
  giveUpText: {
    color: C.red,
  },
  confirmBox: {
    width: "100%",
    maxWidth: 390,
    borderWidth: 1,
    borderColor: "#B84A3930",
    backgroundColor: C.redLight,
    borderRadius: 12,
    padding: 13,
  },
  confirmText: {
    color: C.text,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
  },
  confirmActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  confirmButton: {
    flex: 1,
    paddingHorizontal: 8,
  },
  timeGrid: {
    width: "100%",
    maxWidth: 460,
    flexDirection: "row",
    gap: 9,
    marginTop: 25,
  },
  timeBox: {
    flex: 1,
    alignItems: "center",
    backgroundColor: C.surface,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 3,
  },
  timeValue: {
    color: C.text,
    fontSize: 30,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  timeLabel: {
    color: C.muted,
    fontSize: 10,
    marginTop: 7,
  },
  startDate: {
    alignItems: "center",
    marginTop: 22,
    gap: 6,
  },
  startDateLabel: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  startDateValue: {
    color: C.text,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  progressCard: {
    marginTop: 26,
    padding: 15,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    backgroundColor: C.white,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 13,
  },
  progressHeading: {
    flex: 1,
  },
  progressTitle: {
    color: C.text,
    fontSize: 13,
    fontWeight: "800",
  },
  progressDescription: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  progressPercent: {
    color: C.green,
    fontSize: 15,
    fontWeight: "800",
  },
  progressTrack: {
    width: "100%",
    height: 10,
    backgroundColor: C.greenLight,
    borderRadius: 20,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: C.green,
    borderRadius: 20,
  },
  milestones: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 17,
  },
  milestone: {
    alignItems: "center",
    gap: 5,
  },
  milestoneCircle: {
    width: 21,
    height: 21,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.greenLight,
  },
  milestoneCircleDone: {
    backgroundColor: C.green,
  },
  milestoneCheck: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  milestoneCheckDone: {
    color: C.white,
  },
  milestoneLabel: {
    color: C.subtle,
    fontSize: 9,
  },
  milestoneLabelDone: {
    color: C.green,
    fontWeight: "800",
  },
  footer: {
    width: "100%",
    alignItems: "center",
    paddingTop: 7,
    paddingBottom: 8,
  },
  adPlaceholder: {
    width: "100%",
    minHeight: 55,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#C9CEC5",
    borderRadius: 12,
    backgroundColor: "#F7F6F2B0",
  },
  adTitle: {
    color: C.subtle,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  adSubtitle: {
    color: C.subtle,
    fontSize: 9,
    marginTop: 3,
  },
  footerText: {
    color: "#849188",
    fontSize: 9,
    marginTop: 10,
  },
});
