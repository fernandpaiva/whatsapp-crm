using Microsoft.AspNetCore.Mvc;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Api.Controllers;

/// <summary>Porta de entrada das mensagens, no lugar do webhook do WhatsApp.</summary>
[ApiController]
[Route("api/webhook")]
public class WebhookController : ControllerBase
{
    private readonly MessageService _messages;

    public WebhookController(MessageService messages) => _messages = messages;

    [HttpPost("whatsapp")]
    public async Task<ActionResult<MessageDto>> Receive(IncomingMessageRequest request, CancellationToken ct)
    {
        var digits = MessageService.NormalizePhone(request.Phone);
        if (digits.Length is < 10 or > 13)
        {
            ModelState.AddModelError(nameof(request.Phone), "Telefone deve ter de 10 a 13 dígitos (com DDD).");
            return ValidationProblem(ModelState);
        }

        var message = await _messages.ReceiveAsync(request, ct);
        return Created($"/api/contacts/{message.ContactId}/messages", message);
    }
}
