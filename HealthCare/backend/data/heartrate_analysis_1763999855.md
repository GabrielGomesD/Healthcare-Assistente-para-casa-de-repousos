# Análise de Medições Cardíacas

Gerado em: 2025-11-24 15:57:35

## métricas (bruto)

```
{'count': 5595, 'avg_bpm': 78.4, 'min_bpm': 45.0, 'max_bpm': 135.0, 'top_patients_by_records': [{'patient_id': 2, 'name': 'Beatriz Cardoso', 'avg_bpm': 81.8, 'records': 195}, {'patient_id': 3, 'name': 'Carla Goncalves', 'avg_bpm': 83.3, 'records': 195}, {'patient_id': 4, 'name': 'Daniel Almeida', 'avg_bpm': 82.1, 'records': 195}, {'patient_id': 5, 'name': 'Eduardo Esteves', 'avg_bpm': 76.2, 'records': 195}, {'patient_id': 6, 'name': 'Fernanda Dias', 'avg_bpm': 79.8, 'records': 195}, {'patient_id': 7, 'name': 'Gustavo Cardoso', 'avg_bpm': 76.6, 'records': 185}, {'patient_id': 8, 'name': 'Helena Iglesias', 'avg_bpm': 75.8, 'records': 185}, {'patient_id': 9, 'name': 'Igor Goncalves', 'avg_bpm': 76.3, 'records': 185}, {'patient_id': 10, 'name': 'Juliana Henrique', 'avg_bpm': 77.8, 'records': 185}, {'patient_id': 11, 'name': 'Karen Cardoso', 'avg_bpm': 77.7, 'records': 185}], 'anomalies_count': 383, 'anomalies_sample': [{'id': 13, 'patient_id': 3, 'patient_name': 'Carla Goncalves', 'date': '2025-11-12', 'bpm': 130.0, 'notes': 'Monitoramento diario'}, {'id': 33, 'patient_id': 7, 'patient_name': 'Gustavo Cardoso', 'date': '2025-11-12', 'bpm': 48.0, 'notes': 'Monitoramento diario'}, {'id': 53, 'patient_id': 11, 'patient_name': 'Karen Cardoso', 'date': '2025-11-12', 'bpm': 125.0, 'notes': 'Monitoramento diario'}, {'id': 88, 'patient_id': 18, 'patient_name': 'Rafael Cardoso', 'date': '2025-11-12', 'bpm': 45.0, 'notes': 'Monitoramento diario'}, {'id': 123, 'patient_id': 25, 'patient_name': 'Yasmin Esteves', 'date': '2025-11-12', 'bpm': 132.0, 'notes': 'Monitoramento diario'}, {'id': 151, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-24', 'bpm': 130.0, 'notes': 'Registro autom?tico'}, {'id': 152, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-23', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 156, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-19', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 157, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-18', 'bpm': 125.0, 'notes': 'Registro autom?tico'}, {'id': 158, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-17', 'bpm': 130.0, 'notes': 'Registro autom?tico'}, {'id': 159, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-16', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 160, 'patient_id': 2, 'patient_name': 'Beatriz Cardoso', 'date': '2025-11-15', 'bpm': 125.0, 'notes': 'Registro autom?tico'}, {'id': 171, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-24', 'bpm': 45.0, 'notes': 'Registro autom?tico'}, {'id': 172, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-23', 'bpm': 45.0, 'notes': 'Registro autom?tico'}, {'id': 173, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-22', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 176, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-19', 'bpm': 45.0, 'notes': 'Registro autom?tico'}, {'id': 178, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-17', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 180, 'patient_id': 4, 'patient_name': 'Daniel Almeida', 'date': '2025-11-15', 'bpm': 48.0, 'notes': 'Registro autom?tico'}, {'id': 192, 'patient_id': 6, 'patient_name': 'Fernanda Dias', 'date': '2025-11-23', 'bpm': 45.0, 'notes': 'Registro autom?tico'}, {'id': 195, 'patient_id': 6, 'patient_name': 'Fernanda Dias', 'date': '2025-11-20', 'bpm': 130.0, 'notes': 'Registro autom?tico'}]}
```

## Análise (IA)

# Pacientes em Risco

| Nome do Paciente       | Data/Hora           | BPM   | Motivo do Alerta                       | Orientação                                    |
|------------------------|---------------------|-------|----------------------------------------|-----------------------------------------------|
| Beatriz Cardoso        | 2025-11-23 00:00    | 48    | Bradicardia <50                        | Monitorar e repetir medida. Acionar médico se persistir. |
| Beatriz Cardoso        | 2025-11-24 00:00    | 130   | Taquicardia >120                       | Monitorar e acionar médico imediatamente.    |
| Carla Goncalves        | 2025-11-12 00:00    | 130   | Taquicardia >120                       | Monitorar e acionar médico imediatamente.    |
| Gustavo Cardoso        | 2025-11-12 00:00    | 48    | Bradicardia <50                        | Monitorar e repetir medida. Acionar médico se persistir. |
| Daniel Almeida         | 2025-11-24 00:00    | 45    | Bradicardia <50                        | Monitorar e repetir medida. Acionar médico se persistir. |
| Yasmin Esteves         | 2025-11-12 00:00    | 132   | Taquicardia >120                       | Monitorar e acionar médico imediatamente.    |
| Karen Cardoso          | 2025-11-12 00:00    | 125   | Taquicardia >120                       | Monitorar e acionar médico imediatamente.    |
| Rafael Cardoso         | 2025-11-12 00:00    | 45    | Bradicardia <50                        | Monitorar e repetir medida. Acionar médico se persistir. |
| Fernanda Dias          | 2025-11-23 00:00    | 45    | Bradicardia <50                        | Monitorar e repetir medida. Acionar médico se persistir. |

---

## Resumo Executivo
O monitoramento dos batimentos cardíacos dos pacientes do lar de idosos revelou 383 registros de anomalias, com destaque para casos de bradicardia e taquicardia. Os dados indicam que Beatriz Cardoso, Carla Goncalves e outros pacientes apresentaram variações significativas nos BPM, exigindo atenção imediata e acompanhamento médico.

---

## Métricas Principais
- Total de Registros: 5595
- Média de BPM: 78.4
- Mínimo de BPM: 45.0
- Máximo de BPM: 135.0

---

## Recomendações Práticas
- **Monitorar regularmente** os batimentos cardíacos dos pacientes, especialmente aqueles com histórico de anomalias.
- **Repetir a medição** em casos de batimentos fora da faixa normal e acionar um médico se a anomalia persistir.
- **Registrar todas as medições** e anotar quaisquer sintomas associados para facilitar a avaliação médica.

---

## Tendências por Paciente
1. **Beatriz Cardoso**: 195 registros, média de 81.8 BPM, com episódios de bradicardia e taquicardia.
2. **Carla Goncalves**: 195 registros, média de 83.3 BPM, com episódios de taquicardia.
3. **Daniel Almeida**: 195 registros, média de 82.1 BPM, com episódios de bradicardia.
4. **Eduardo Esteves**: 195 registros, média de 76.2 BPM, sem anomalias significativas.
5. **Fernanda Dias**: 195 registros, média de 79.8 BPM, com episódios de bradicardia e taqu