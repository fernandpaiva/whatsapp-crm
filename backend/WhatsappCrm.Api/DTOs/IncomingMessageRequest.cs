using System.ComponentModel.DataAnnotations;

namespace WhatsappCrm.Api.DTOs;

/// <summary>
/// O que o "WhatsApp" (nosso simulador) manda para o back-end a cada mensagem do cliente,
/// no papel de um webhook de integração.
/// </summary>
public record IncomingMessageRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Name,
    [Required, StringLength(30, MinimumLength = 8)] string Phone,
    [Required, StringLength(4096, MinimumLength = 1)] string Text);
