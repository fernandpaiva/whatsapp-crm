using Anthropic.Exceptions;
using Microsoft.AspNetCore.Mvc;
using WhatsappCrm.Api.DTOs;
using WhatsappCrm.Api.Services;

namespace WhatsappCrm.Api.Controllers;

[ApiController]
[Route("api/ai")]
public class AiController : ControllerBase
{
    private readonly AiAssistantService _ai;
    private readonly ILogger<AiController> _logger;

    public AiController(AiAssistantService ai, ILogger<AiController> logger)
    {
        _ai = ai;
        _logger = logger;
    }

    /// <summary>O front usa para mostrar ou esconder o botão de IA.</summary>
    [HttpGet("status")]
    public object Status() => new { enabled = _ai.IsConfigured };

    [HttpPost("contacts/{id:int}/assist")]
    public async Task<ActionResult<AiAssistResponse>> Assist(int id, CancellationToken ct)
    {
        if (!_ai.IsConfigured)
            return Problem("IA não configurada: defina Anthropic:ApiKey.", statusCode: StatusCodes.Status503ServiceUnavailable);

        try
        {
            var result = await _ai.AssistAsync(id, ct);
            return result is null ? NotFound() : result;
        }
        catch (Exception ex) when (ex is AiUnavailableException or AnthropicApiException)
        {
            _logger.LogError(ex, "Falha ao gerar sugestão de IA para o contato {ContactId}", id);
            return Problem("Não foi possível gerar a sugestão agora. Tente de novo.", statusCode: StatusCodes.Status502BadGateway);
        }
    }
}
